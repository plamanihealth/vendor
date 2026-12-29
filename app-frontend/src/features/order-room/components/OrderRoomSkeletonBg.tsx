export function OrderRoomSkeletonBg() {
  return (
    <div
      className="absolute inset-0 flex blur-[6px] select-none pointer-events-none"
      aria-hidden="true"
    >
      {/* Left 360px skeleton column */}
      <div className="hidden md:flex w-[360px] shrink-0 bg-surface border-r border-outline flex-col">
        <div className="h-16 px-5 border-b border-outline flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-outline" />
          <div className="w-24 h-4 rounded-full bg-outline" />
        </div>
        <div className="p-4 border-b border-outline flex flex-col gap-3">
          <div className="h-9 rounded-lg bg-pill-track border border-outline" />
          <div className="flex items-center gap-2">
            <div className="w-12 h-6 rounded-full bg-outline" />
            <div className="w-14 h-6 rounded-full bg-pill-track" />
            <div className="w-16 h-6 rounded-full bg-pill-track" />
          </div>
        </div>
        <div className="p-3 flex flex-col gap-2.5 flex-1">
          {[true, false, false, false].map((isActive, idx) => (
            <div
              key={idx}
              className={
                isActive
                  ? 'h-16 rounded-xl bg-pill-track border border-outline p-3 flex items-center gap-3'
                  : 'h-16 rounded-xl bg-surface border border-outline p-3 flex items-center gap-3'
              }
            >
              <div
                className={
                  isActive
                    ? 'w-10 h-10 rounded-full bg-outline shrink-0'
                    : 'w-10 h-10 rounded-full bg-pill-track shrink-0'
                }
              />
              <div className="flex-1 flex flex-col gap-2">
                <div
                  className={
                    isActive
                      ? 'w-3/4 h-3 rounded-full bg-outline'
                      : 'w-2/3 h-3 rounded-full bg-pill-track'
                  }
                />
                <div
                  className={
                    isActive
                      ? 'w-1/2 h-2.5 rounded-full bg-outline'
                      : 'w-2/5 h-2.5 rounded-full bg-pill-track'
                  }
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right skeleton chat pane */}
      <div className="flex-1 bg-surface-porcelain flex flex-col">
        <div className="h-16 bg-surface border-b border-outline px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-pill-track" />
            <div className="flex flex-col gap-2">
              <div className="w-44 h-3.5 rounded-full bg-outline" />
              <div className="w-32 h-2.5 rounded-full bg-pill-track" />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-20 h-7 rounded-full bg-pill-track" />
            <div className="w-8 h-8 rounded-full bg-pill-track" />
            <div className="w-9 h-9 rounded-full bg-outline" />
          </div>
        </div>

        <div className="flex-1 p-8 flex flex-col justify-center gap-6 max-w-4xl w-full mx-auto">
          <div className="self-start w-72 sm:w-80 h-20 rounded-2xl bg-surface border border-outline p-4 flex flex-col justify-center gap-2.5">
            <div className="w-2/3 h-3 rounded-full bg-pill-track" />
            <div className="w-full h-2.5 rounded-full bg-pill-track" />
          </div>
          <div className="self-end w-64 sm:w-72 h-16 rounded-2xl bg-pill-track border border-outline p-4 flex flex-col justify-center gap-2.5">
            <div className="w-4/5 h-3 rounded-full bg-outline" />
            <div className="w-1/2 h-2.5 rounded-full bg-outline" />
          </div>
          <div className="self-start w-80 sm:w-96 h-20 rounded-2xl bg-surface border border-outline p-4 flex flex-col justify-center gap-2.5">
            <div className="w-1/2 h-3 rounded-full bg-pill-track" />
            <div className="w-5/6 h-2.5 rounded-full bg-pill-track" />
          </div>
          <div className="self-end w-72 sm:w-80 h-16 rounded-2xl bg-pill-track border border-outline p-4 flex flex-col justify-center gap-2.5">
            <div className="w-3/4 h-3 rounded-full bg-outline" />
            <div className="w-2/5 h-2.5 rounded-full bg-outline" />
          </div>
        </div>

        <div className="h-[68px] bg-surface border-t border-outline px-6 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-pill-track" />
          <div className="flex-1 h-10 rounded-xl bg-pill-track border border-outline" />
          <div className="w-20 h-10 rounded-xl bg-outline" />
        </div>
      </div>
    </div>
  );
}
