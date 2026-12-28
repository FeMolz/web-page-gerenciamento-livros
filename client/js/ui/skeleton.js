export function renderBookGridSkeleton(count = 6) {
  let cards = '';
  for (let i = 0; i < count; i += 1) {
    cards += `
      <div class="rounded-2xl bg-surface border border-border-subtle overflow-hidden animate-pulse">
        <div class="aspect-[2/3] bg-surface-hover"></div>
        <div class="p-2.5 sm:p-3.5 space-y-2">
          <div class="h-4 bg-surface-hover rounded w-4/5"></div>
          <div class="h-3 bg-surface-hover rounded w-3/5"></div>
          <div class="h-5 bg-surface-hover rounded-full w-20 mt-2"></div>
        </div>
      </div>
    `;
  }
  return `<div class="grid grid-cols-2 @[520px]:grid-cols-3 @[760px]:grid-cols-4 @[1020px]:grid-cols-5 @[1280px]:grid-cols-6 gap-3 sm:gap-4 lg:gap-5">${cards}</div>`;
}

export function renderListSkeleton(count = 3) {
  let rows = '';
  for (let i = 0; i < count; i += 1) {
    rows += `
      <div class="p-3 rounded-xl bg-surface-hover/50 border border-border-subtle animate-pulse flex items-center gap-3">
        <div class="w-9 h-9 rounded-full bg-surface-hover shrink-0"></div>
        <div class="flex-1 space-y-1.5">
          <div class="h-3.5 bg-surface-hover rounded w-2/3"></div>
          <div class="h-3 bg-surface-hover rounded w-1/2"></div>
        </div>
      </div>
    `;
  }
  return `<div class="space-y-2.5">${rows}</div>`;
}
