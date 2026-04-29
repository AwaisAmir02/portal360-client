"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { LogOut } from "lucide-react";

import {
  Navbar,
  NavBody,
  NavItems,
  MobileNav,
  NavbarLogo,
  NavbarButton,
  MobileNavHeader,
  MobileNavToggle,
  MobileNavMenu,
} from "@/components/ui/resizable-navbar";
import { ThemeToggle } from "@/components/theme-toggle";
import { apiPost, clearPortalTokens } from "@/lib/api-client";

/** Prefix hash-only links with "/" when not on the homepage. */
function resolveLink(link: string, pathname: string): string {
  if (link.startsWith("#") && pathname !== "/") {
    return `/${link}`;
  }
  return link;
}

const navItems = [
  {
    name: "Solutions",
    link: "#solutions",
    children: [
      { name: "Software for Accountants", link: "#solutions-accountants" },
      { name: "Platform for Bookkeepers", link: "#solutions-bookkeepers" },
      { name: "Tools for Fractional CFOs", link: "#solutions-cfos" },
      { name: "Advisory Firm Management", link: "#solutions-advisory" },
    ],
  },
  {
    name: "Features",
    link: "#features",
    children: [
      { name: "CRM & Client Onboarding", link: "#crm-onboarding" },
      { name: "Communication Centre", link: "#communication" },
      { name: "Productivity Centre", link: "#productivity" },
      { name: "Entity & File Management", link: "#entity-management" },
      { name: "Client Approvals & eSignatures", link: "#esignatures" },
    ],
  },
  { name: "Integrations", link: "#integration" },
  { name: "Security", link: "#security" },
  { name: "Pricing", link: "#pricing" },
  {
    name: "Resources",
    link: "#blog",
    children: [
      { name: "Blog", link: "#blog" },
      { name: "Help Centre", link: "#help" },
    ],
  },
  { name: "Contact", link: "/contact" },
  { name: "Packages", link: "/packages" },
];

function PortalLogo() {
  return (
    <>
      <Image
        src="/branding/logo.png"
        alt="Portal360"
        width={160}
        height={40}
        className="h-8 w-auto dark:hidden"
        priority
      />
      <Image
        src="/branding/tranparent_logo.png"
        alt="Portal360"
        width={160}
        height={40}
        className="hidden h-8 w-auto dark:block"
        priority
      />
    </>
  );
}

export function PortalHeader() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const isOnboardingFlow = pathname?.startsWith("/get-started");
  const router = useRouter();
  const [loggedIn, setLoggedIn] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 72);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const read = () => {
      if (typeof window === "undefined") return;
      setLoggedIn(Boolean(window.localStorage.getItem("portal360-access-token")));
    };

    read();
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, []);

  const onLogout = async () => {
    setAuthLoading(true);
    try {
      await apiPost("/api/auth/logout", {});
    } catch {
      // Still clear local auth state even if backend logout fails.
    } finally {
      if (typeof window !== "undefined") {
        clearPortalTokens();
      }
      setLoggedIn(false);
      setAuthLoading(false);
      setIsMobileMenuOpen(false);
      router.push("/sign-in");
    }
  };

  return (
    <header className="fixed inset-x-0 top-0 z-[200] w-full overflow-visible pt-3 sm:pt-4">
      <Navbar>
        <NavBody>
          <NavbarLogo href="/">
            <PortalLogo />
          </NavbarLogo>
          {!isOnboardingFlow ? (
            <NavItems
              items={navItems}
              visible={scrolled}
              onItemClick={() => setIsMobileMenuOpen(false)}
            />
          ) : null}
          <div className="relative z-30 flex shrink-0 items-center gap-2 sm:gap-3">
            <ThemeToggle />
            {loggedIn ? (
              <NavbarButton
                as="button"
                onClick={onLogout}
                variant="secondary"
                disabled={authLoading}
              >
                <span className="inline-flex items-center gap-2">
                  <LogOut className="size-4" />
                  {authLoading ? "Logging out…" : "Logout"}
                </span>
              </NavbarButton>
            ) : !isOnboardingFlow ? (
              <NavbarButton as="a" href="/sign-in" variant="secondary">
                Sign in
              </NavbarButton>
            ) : null}
          </div>
        </NavBody>

        <MobileNav>
          <MobileNavHeader>
            <NavbarLogo href="/">
              <PortalLogo />
            </NavbarLogo>
            {!isOnboardingFlow ? (
              <MobileNavToggle
                isOpen={isMobileMenuOpen}
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              />
            ) : null}
          </MobileNavHeader>

          {!isOnboardingFlow ? (
            <MobileNavMenu
              isOpen={isMobileMenuOpen}
              onClose={() => setIsMobileMenuOpen(false)}
            >
              <ul className="m-0 flex w-full list-none flex-col gap-1 p-0">
                {navItems.map((item, idx) => (
                  <li key={`mobile-${idx}`}>
                    <a
                      href={resolveLink(item.link, pathname)}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="block rounded-md px-2 py-2 text-neutral-600 dark:text-neutral-300"
                    >
                      {item.name}
                    </a>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex w-full flex-col gap-3 border-t border-neutral-200 pt-4 dark:border-neutral-800">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-neutral-500 dark:text-neutral-400">
                    Theme
                  </span>
                  <ThemeToggle />
                </div>
                <NavbarButton
                  as={loggedIn ? "button" : "a"}
                  href={loggedIn ? undefined : "/sign-in"}
                  onClick={loggedIn ? onLogout : () => setIsMobileMenuOpen(false)}
                  variant="primary"
                  className="w-full"
                >
                  {loggedIn ? "Logout" : "Sign in"}
                </NavbarButton>
              </div>
            </MobileNavMenu>
          ) : null}
        </MobileNav>
      </Navbar>
    </header>
  );
}
