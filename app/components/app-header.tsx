import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { UserMenu } from "@/components/user-menu";

/**
 * Site masthead. The add-recipe CTA is opt-in: only the library/home view
 * passes `showAddRecipe`, since on edit trips it would point at itself.
 */
export function AppHeader({ showAddRecipe = false }: { showAddRecipe?: boolean }) {
  return (
    <header className="mb-8 flex items-center justify-between border-b-2 border-border pb-4">
      <Link
        to="/"
        className="inline-block -rotate-1 rounded-base border-2 border-border bg-main px-4 py-2 text-xl font-heading text-main-foreground shadow-shadow no-underline transition-transform hover:-rotate-2"
      >
        Wyllie Veth Cookbook
      </Link>
      <div className="flex items-center gap-2">
        {showAddRecipe && (
          <Button size="sm" render={<Link to="/recipes/new" />}>
            + Add recipe
          </Button>
        )}
        <UserMenu />
      </div>
    </header>
  );
}
