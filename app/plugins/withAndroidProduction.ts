/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import {
  AndroidConfig,
  type ConfigPlugin,
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
  withGradleProperties,
  withMainApplication,
  withStringsXml,
} from 'expo/config-plugins';

export interface AndroidProductionPluginProps {
  usesCleartextTraffic?: boolean;
}

const PROGUARD_MARKER_START = '# >>> Plamani release keep rules';
const PROGUARD_RULES_BLOCK = `${PROGUARD_MARKER_START}
-keep class com.plamani.app.callerid.** { *; }
-keep class com.plamani.app.dev.callerid.** { *; }
-keep class com.plamani.app.followup.** { *; }
-keep class com.plamani.app.dev.followup.** { *; }
-keep class com.plamani.app.network.** { *; }
-keep class com.plamani.app.dev.network.** { *; }
-keep class expo.modules.sqlite.** { *; }
-keep class com.reactnativegooglesignin.** { *; }
-keep class com.google.android.gms.auth.api.signin.** { *; }
-keep class com.facebook.react.bridge.** { *; }
# <<< Plamani release keep rules`;

function buildResilientNetworkKt(packageName: string): string {
  return `package ${packageName}.network

import com.facebook.react.modules.network.OkHttpClientFactory
import com.facebook.react.modules.network.OkHttpClientProvider
import okhttp3.Dns
import okhttp3.OkHttpClient
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.Inet4Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.Socket
import java.net.URL
import java.net.UnknownHostException
import java.util.concurrent.Callable
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import javax.net.ssl.HttpsURLConnection

/**
 * Custom OkHttpClientFactory that avoids infinite connect stalls in React Native's default
 * OkHttpClientProvider and prioritizes TCP-reachable IPs when an ISP drops one CDN anycast IP.
 */
class ResilientOkHttpClientFactory : OkHttpClientFactory {
    override fun createNewNetworkModuleClient(): OkHttpClient {
        return OkHttpClientProvider.createClientBuilder()
            .connectTimeout(5, TimeUnit.SECONDS)
            .readTimeout(25, TimeUnit.SECONDS)
            .writeTimeout(25, TimeUnit.SECONDS)
            .retryOnConnectionFailure(true)
            .dns(ResilientDns())
            .build()
    }
}

private class ResilientDns : Dns {
    private data class CachedEntry(
        val addresses: List<InetAddress>,
        val expiresAtMs: Long,
    )

    private val cache = ConcurrentHashMap<String, CachedEntry>()

    override fun lookup(hostname: String): List<InetAddress> {
        val now = System.currentTimeMillis()
        val cached = cache[hostname]
        if (cached != null && cached.expiresAtMs > now && cached.addresses.isNotEmpty()) {
            return cached.addresses
        }

        val resolved = prioritizeIpv4(resolveWithDohFallback(hostname))
        if (resolved.size <= 1) {
            if (resolved.isNotEmpty()) {
                cache[hostname] = CachedEntry(resolved, now + CACHE_TTL_MS)
            } else {
                cache.remove(hostname)
            }
            return resolved
        }

        val (sorted, anyReachable) = rankReachableFirst(resolved)
        if (anyReachable) {
            cache[hostname] = CachedEntry(sorted, now + CACHE_TTL_MS)
        } else {
            cache.remove(hostname)
        }
        return sorted
    }

    private fun resolveWithDohFallback(hostname: String): List<InetAddress> {
        val systemResults = try {
            Dns.SYSTEM.lookup(hostname)
        } catch (_: UnknownHostException) {
            emptyList()
        }

        if (systemResults.isNotEmpty()) {
            return systemResults
        }

        val dohResults = lookupViaCloudflareDoh(hostname)
        if (dohResults.isNotEmpty()) {
            return dohResults
        }

        throw UnknownHostException("Unable to resolve host: $hostname")
    }

    private fun lookupViaCloudflareDoh(hostname: String): List<InetAddress> {
        var conn: HttpsURLConnection? = null
        return try {
            val url = URL("https://1.1.1.1/dns-query?name=$hostname&type=A")
            conn = (url.openConnection() as HttpsURLConnection).apply {
                connectTimeout = 3000
                readTimeout = 3000
                setRequestProperty("Accept", "application/dns-json")
            }
            if (conn.responseCode !in 200..299) {
                return emptyList()
            }
            val body = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
            val json = JSONObject(body)
            val answers = json.optJSONArray("Answer") ?: return emptyList()
            val out = ArrayList<InetAddress>(answers.length())
            for (i in 0 until answers.length()) {
                val item = answers.optJSONObject(i) ?: continue
                if (item.optInt("type") == 1) {
                    val ip = item.optString("data").trim()
                    if (ip.isNotEmpty()) {
                        runCatching { InetAddress.getByName(ip) }.getOrNull()?.let { out.add(it) }
                    }
                }
            }
            out
        } catch (_: Exception) {
            emptyList()
        } finally {
            conn?.disconnect()
        }
    }

    private fun prioritizeIpv4(addresses: List<InetAddress>): List<InetAddress> {
        return addresses.sortedBy { if (it is Inet4Address) 0 else 1 }
    }

    private fun rankReachableFirst(addresses: List<InetAddress>): Pair<List<InetAddress>, Boolean> {
        val ordered = prioritizeIpv4(addresses).take(4)
        val pool = Executors.newFixedThreadPool(ordered.size.coerceAtLeast(1))
        return try {
            val futures = ordered.mapIndexed { index, address ->
                index to pool.submit(Callable {
                    val startNs = System.nanoTime()
                    val ok = probeTcp443(address)
                    val latencyNs = if (ok) System.nanoTime() - startNs else Long.MAX_VALUE
                    Triple(address, ok, latencyNs)
                })
            }

            val probed = futures.map { (idx, future) ->
                try {
                    idx to future.get(PROBE_TIMEOUT_MS + 150L, TimeUnit.MILLISECONDS)
                } catch (_: Exception) {
                    idx to Triple(ordered[idx], false, Long.MAX_VALUE)
                }
            }

            val anyReachable = probed.any { it.second.second }
            val sorted = probed
                .sortedWith(
                    compareByDescending<Pair<Int, Triple<InetAddress, Boolean, Long>>> {
                        it.second.second
                    }.thenBy {
                        if (it.second.first is Inet4Address) 0 else 1
                    }.thenBy { it.second.third }.thenBy { it.first }
                )
                .map { it.second.first }
            sorted to anyReachable
        } finally {
            pool.shutdownNow()
        }
    }

    private fun probeTcp443(address: InetAddress): Boolean {
        return try {
            Socket().use { socket ->
                socket.connect(InetSocketAddress(address, 443), PROBE_TIMEOUT_MS)
                true
            }
        } catch (_: Exception) {
            false
        }
    }

    companion object {
        private const val PROBE_TIMEOUT_MS = 450
        private const val CACHE_TTL_MS = 15 * 60 * 1000L
    }
}
`;
}

const RELEASE_SIGNING_MARKER = '// Plamani release signing';

interface ReleaseSigningProps {
  storeFile: string;
  keyAlias: string;
  storePassword: string;
  keyPassword: string;
}

function resolveReleaseSigningProps(projectRoot: string): ReleaseSigningProps | null {
  const propsPath = path.join(projectRoot, 'credentials', 'keystore.properties');
  const fileValues: Record<string, string> = {};

  if (fs.existsSync(propsPath)) {
    const lines = fs.readFileSync(propsPath, 'utf8').split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) {
        continue;
      }
      const eqIdx = line.indexOf('=');
      if (eqIdx <= 0) {
        continue;
      }
      const key = line.slice(0, eqIdx).trim();
      const val = line.slice(eqIdx + 1).trim();
      if (key && val) {
        fileValues[key] = val;
      }
    }
  }

  const storeFile =
    process.env.PLAMANI_UPLOAD_STORE_FILE?.trim() ||
    fileValues.PLAMANI_UPLOAD_STORE_FILE ||
    '';
  const keyAlias =
    process.env.PLAMANI_UPLOAD_KEY_ALIAS?.trim() ||
    fileValues.PLAMANI_UPLOAD_KEY_ALIAS ||
    '';
  const storePassword =
    process.env.PLAMANI_UPLOAD_STORE_PASSWORD?.trim() ||
    fileValues.PLAMANI_UPLOAD_STORE_PASSWORD ||
    '';
  const keyPassword =
    process.env.PLAMANI_UPLOAD_KEY_PASSWORD?.trim() ||
    fileValues.PLAMANI_UPLOAD_KEY_PASSWORD ||
    '';

  if (!storeFile || !keyAlias || !storePassword || !keyPassword) {
    return null;
  }

  const resolvedKeystorePath = path.resolve(projectRoot, 'android', 'app', storeFile);
  if (!fs.existsSync(resolvedKeystorePath)) {
    return null;
  }

  return { storeFile, keyAlias, storePassword, keyPassword };
}

function upsertGradleProperty(
  properties: AndroidConfig.Properties.PropertiesItem[],
  key: string,
  value: string
): void {
  const existing = properties.find(
    (item) => item.type === 'property' && item.key === key
  );
  if (existing && existing.type === 'property') {
    existing.value = value;
  } else {
    properties.push({ type: 'property', key, value });
  }
}

export const withAndroidProduction: ConfigPlugin<AndroidProductionPluginProps | void> = (
  config,
  props
) => {
  const usesCleartextTraffic = props?.usesCleartextTraffic ?? false;

  config = withGradleProperties(config, (mod) => {
    upsertGradleProperty(mod.modResults, 'android.enableMinifyInReleaseBuilds', 'true');
    const signing = resolveReleaseSigningProps(mod.modRequest.projectRoot);
    if (signing) {
      upsertGradleProperty(mod.modResults, 'PLAMANI_UPLOAD_STORE_FILE', signing.storeFile);
      upsertGradleProperty(mod.modResults, 'PLAMANI_UPLOAD_KEY_ALIAS', signing.keyAlias);
      upsertGradleProperty(
        mod.modResults,
        'PLAMANI_UPLOAD_STORE_PASSWORD',
        signing.storePassword
      );
      upsertGradleProperty(mod.modResults, 'PLAMANI_UPLOAD_KEY_PASSWORD', signing.keyPassword);
    }
    return mod;
  });

  config = withAppBuildGradle(config, (mod) => {
    let contents = mod.modResults.contents;

    if (!contents.includes(RELEASE_SIGNING_MARKER)) {
      const releaseSigningBlock = `        ${RELEASE_SIGNING_MARKER}
        release {
            if (project.hasProperty('PLAMANI_UPLOAD_STORE_FILE')) {
                storeFile file(PLAMANI_UPLOAD_STORE_FILE)
                storePassword PLAMANI_UPLOAD_STORE_PASSWORD
                keyAlias PLAMANI_UPLOAD_KEY_ALIAS
                keyPassword PLAMANI_UPLOAD_KEY_PASSWORD
            }
        }`;

      contents = contents.replace(
        /(signingConfigs\s*\{\s*debug\s*\{[\s\S]*?\}\s*)(\})/m,
        `$1${releaseSigningBlock}\n    $2`
      );
    }

    contents = contents.replace(
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)(signingConfig\s+signingConfigs\.debug)/m,
      "$1signingConfig project.hasProperty('PLAMANI_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug"
    );

    if (!contents.includes('def isProd = (System.getenv("APP_PROFILE") ?: "dev") == "prod"')) {
      contents = contents.replace(
        /(defaultConfig\s*\{)/m,
        'def isProd = (System.getenv("APP_PROFILE") ?: "dev") == "prod"\n    $1'
      );
    }
    contents = contents.replace(
      /applicationId\s+['"][^'"]+['"]/,
      "applicationId isProd ? 'com.plamani.app' : 'com.plamani.app.dev'"
    );
    if (!contents.includes("resValue 'string', 'app_name'")) {
      contents = contents.replace(
        /(applicationId\s+isProd\s+\?\s+'com\.plamani\.app'\s+:\s+'com\.plamani\.app\.dev')/,
        "$1\n        resValue 'string', 'app_name', isProd ? 'Plamani' : 'Plamani (Dev)'"
      );
    }

    mod.modResults.contents = contents;
    return mod;
  });

  config = withStringsXml(config, (mod) => {
    const resources = mod.modResults.resources;
    if (Array.isArray(resources.string)) {
      resources.string = resources.string.filter(
        (item) => item.$?.name !== 'app_name'
      );
    }
    return mod;
  });

  config = withAndroidManifest(config, (mod) => {
    const mainApp = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    mainApp.$['android:usesCleartextTraffic'] = usesCleartextTraffic ? 'true' : 'false';
    return mod;
  });

  config = withMainApplication(config, (mod) => {
    const packageName = mod.android?.package ?? 'com.plamani.app';
    let contents = mod.modResults.contents;

    const providerImport = 'import com.facebook.react.modules.network.OkHttpClientProvider';
    const factoryImport = `import ${packageName}.network.ResilientOkHttpClientFactory`;

    if (!contents.includes(providerImport)) {
      contents = contents.replace(
        'import com.facebook.react.ReactApplication',
        `import com.facebook.react.ReactApplication\n${providerImport}`
      );
    }
    if (!contents.includes(factoryImport)) {
      contents = contents.replace(
        'import com.facebook.react.ReactApplication',
        `import com.facebook.react.ReactApplication\n${factoryImport}`
      );
    }
    if (!contents.includes('ResilientOkHttpClientFactory()')) {
      contents = contents.replace(
        'loadReactNative(this)',
        'OkHttpClientProvider.setOkHttpClientFactory(ResilientOkHttpClientFactory())\n    loadReactNative(this)'
      );
    }

    mod.modResults.contents = contents;
    return mod;
  });

  config = withDangerousMod(config, [
    'android',
    async (mod) => {
      const packageName = mod.android?.package ?? 'com.plamani.app';
      const packagePath = packageName.replace(/\./g, path.sep);

      const networkDir = path.join(
        mod.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'java',
        packagePath,
        'network'
      );
      fs.mkdirSync(networkDir, { recursive: true });
      fs.writeFileSync(
        path.join(networkDir, 'ResilientOkHttpClientFactory.kt'),
        buildResilientNetworkKt(packageName),
        'utf8'
      );

      const proguardPath = path.join(
        mod.modRequest.platformProjectRoot,
        'app',
        'proguard-rules.pro'
      );

      if (fs.existsSync(proguardPath)) {
        const existing = fs.readFileSync(proguardPath, 'utf8');
        if (!existing.includes(PROGUARD_MARKER_START)) {
          fs.writeFileSync(
            proguardPath,
            `${existing.trimEnd()}\n\n${PROGUARD_RULES_BLOCK}\n`,
            'utf8'
          );
        }
      }

      return mod;
    },
  ]);

  return config;
};

export default withAndroidProduction;
