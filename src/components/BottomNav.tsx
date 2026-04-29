import { NavLink, useLocation } from "react-router-dom";
import { Home, Camera, Calendar, MessageCircle, User as UserIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { to: "/", icon: Home, label: "Home" },
  { to: "/report", icon: Camera, label: "Report" },
  { to: "/schedule", icon: Calendar, label: "Schedule" },
  { to: "/chat", icon: MessageCircle, label: "Chat" },
  { to: "/profile", icon: UserIcon, label: "Profile" },
];

export function BottomNav() {
  const location = useLocation();
  // Hide on auth & admin
  if (location.pathname.startsWith("/auth") || location.pathname.startsWith("/admin")) return null;

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-background/95 backdrop-blur-md safe-bottom">
      <div className="mx-auto flex max-w-2xl items-stretch justify-between px-2">
        {items.map((it) => (
          <NavLink
            key={it.to}
            to={it.to}
            end={it.to === "/"}
            className={({ isActive }) =>
              cn(
                "flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-medium transition-smooth",
                isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
              )
            }
          >
            {({ isActive }) => (
              <>
                <div
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-2xl transition-smooth",
                    isActive && "bg-primary-soft"
                  )}
                >
                  <it.icon className={cn("h-5 w-5", isActive && "stroke-[2.5]")} />
                </div>
                <span>{it.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
