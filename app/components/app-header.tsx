import { Link } from "react-router";

import { UserMenu } from "@/components/user-menu";

/**
 * Site masthead: wordmark on the left, account menu on the right.
 *
 * Below `sm` the wordmark folds across two lines and drops a size so both fit
 * on one row at phone widths; from `sm` up it is a single line.
 */
export function AppHeader() {
  return (
    <header className="mb-8 flex items-center justify-between gap-2 border-b-2 border-border pb-4">
      <Link
        to="/"
        className="inline-block shrink-0 -rotate-1 rounded-base border-2 border-border bg-main px-3 py-1.5 text-base font-heading leading-tight text-main-foreground shadow-shadow no-underline transition-transform hover:-rotate-2 sm:px-4 sm:py-2 sm:text-xl sm:leading-normal"
      >
        <span className="block sm:inline">Wyllie Veth</span>{" "}
        <span className="block sm:inline">Cookbook</span>
      </Link>
      <div className="flex shrink-0 items-center gap-2">
        <UserMenu />
      </div>
    </header>
  );
}
