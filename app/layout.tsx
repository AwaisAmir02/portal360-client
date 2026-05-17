import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { ChunkLoadRecovery } from "@/components/system/ChunkLoadRecovery";

export const metadata: Metadata = {
  title: {
    default: "Portal 360",
    template: "%s · Portal 360",
  },
  description:
    "Workspace for tasks, CRM, communication, files, and team collaboration.",
  icons: {
    icon: [
      { url: "/favIcon.png", type: "image/png" },
    ],
    apple: [
      { url: "/favIcon.png", type: "image/png" },
    ],
    shortcut: "/favIcon.png",
  },
};

// Inline script source — runs synchronously before React hydration.
// Strips `bis_skin_checked` attributes injected by security browser extensions
// (Bitdefender, Browsec, etc.) so they never reach React's hydration diff.
const STRIP_BIS = `(function(){
  function strip(root){
    if(!root || root.nodeType!==1) return;
    if(root.hasAttribute && root.hasAttribute('bis_skin_checked')){
      root.removeAttribute('bis_skin_checked');
    }
    if(root.querySelectorAll){
      root.querySelectorAll('[bis_skin_checked]').forEach(function(e){
        e.removeAttribute('bis_skin_checked');
      });
    }
  }

  strip(document.documentElement);

  var originalSetAttribute=Element.prototype.setAttribute;
  Element.prototype.setAttribute=function(name,value){
    if(String(name).toLowerCase()==='bis_skin_checked'){
      this.removeAttribute('bis_skin_checked');
      return;
    }
    return originalSetAttribute.call(this,name,value);
  };

  var originalSetAttributeNS=Element.prototype.setAttributeNS;
  Element.prototype.setAttributeNS=function(ns,name,value){
    if(String(name).toLowerCase()==='bis_skin_checked'){
      this.removeAttribute('bis_skin_checked');
      return;
    }
    return originalSetAttributeNS.call(this,ns,name,value);
  };

  var mo=new MutationObserver(function(ms){
    ms.forEach(function(m){
      if(m.type==='attributes'){
        m.target.removeAttribute('bis_skin_checked');
      } else {
        m.addedNodes.forEach(function(n){
          strip(n);
        });
      }
    });
  });
  mo.observe(document.documentElement,{attributes:true,attributeFilter:['bis_skin_checked'],childList:true,subtree:true});

  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',function(){ strip(document.documentElement); },{once:true});
  }
})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
    >
      <head>
        {/* Must be a plain <script> with no defer/async so it runs before any
            extension script can inject bis_skin_checked */}
        <script dangerouslySetInnerHTML={{ __html: STRIP_BIS }} />
      </head>
      <body suppressHydrationWarning className="min-h-screen bg-background">
        <ChunkLoadRecovery />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
