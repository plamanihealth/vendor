interface JsonLdProps {
  data: Record<string, unknown>;
}

/**
 * Renders structured data (schema.org JSON-LD) safely inside a script tag.
 * Escapes `<` to prevent premature script-tag termination.
 */
export function JsonLd({ data }: JsonLdProps) {
  const safeJson = JSON.stringify(data).replace(/</g, '\\u003c');

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJson }}
    />
  );
}
