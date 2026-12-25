export default function DashboardLoading() {
  return (
    <div className="space-y-6 glass-enter">
      <div className="space-y-2.5">
        <div className="h-7 w-52 rounded-xl glass-skeleton" />
        <div className="h-4 w-72 rounded-lg glass-skeleton" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="glass-card rounded-[22px] p-5 space-y-3"
          >
            <div className="h-3 w-24 rounded-md glass-skeleton" />
            <div className="h-7 w-24 rounded-lg glass-skeleton" />
            <div className="h-3 w-32 rounded-md glass-skeleton" />
          </div>
        ))}
      </div>

      <div className="glass-card rounded-[22px] p-6 space-y-4">
        <div className="h-4 w-44 rounded-lg glass-skeleton" />
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-11 w-full rounded-xl glass-skeleton" />
          ))}
        </div>
      </div>
    </div>
  );
}
