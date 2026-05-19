import { simpleIconUrl } from "@/lib/simple-icon-cdn";

/** Mega strip + mobile: `src` = Simple Icons on jsDelivr (pinned); XPM stays local (no SI slug). */
export const headerIntegrationIcons = [
  { label: "MYOB", name: "MYOB", src: simpleIconUrl("myob"), href: "#myob" },
  { label: "Xero", name: "Xero", src: simpleIconUrl("xero"), href: "#xero" },
  {
    label: "QuickBooks",
    name: "QuickBooks",
    src: simpleIconUrl("quickbooks"),
    href: "#quickbooks",
  },
  { label: "XPM", name: "Xero Practice Manager", src: "/assets/integrations/xpm.svg", href: "#xpm" },
  { label: "Gmail", name: "Gmail", src: simpleIconUrl("gmail"), href: "#gmail" },
  {
    label: "Outlook",
    name: "Microsoft Outlook",
    src: simpleIconUrl("microsoftoutlook"),
    href: "#outlook",
  },
  { label: "Files", name: "File center", src: simpleIconUrl("files"), href: "#files" },
] as const;
