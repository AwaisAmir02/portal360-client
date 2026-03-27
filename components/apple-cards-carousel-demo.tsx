"use client";

import React from "react";
import { Carousel, Card } from "@/components/ui/apple-cards-carousel";

export default function AppleCardsCarouselDemo() {
  const cards = data.map((card, index) => (
    <Card key={card.src} card={card} index={index} />
  ));

  return (
    <div className="w-full h-full py-20">
      <h2 className="max-w-7xl pl-4 mx-auto text-xl md:text-5xl font-bold text-neutral-800 dark:text-neutral-200 font-sans">
        Portal360, built to keep everything in sync
      </h2>
      <p className="max-w-3xl pl-4 mx-auto mt-4 text-base md:text-lg text-neutral-600 dark:text-neutral-400 font-sans">
        Client conversations, documents, and workflows—connected in one place.
      </p>
      <Carousel items={cards} />
    </div>
  );
}

const PortalCardContent = ({ blurb }: { blurb: string }) => {
  return (
    <div className="bg-[#F5F5F7] dark:bg-neutral-800 p-8 md:p-14 rounded-3xl">
      <p className="text-neutral-600 dark:text-neutral-400 text-base md:text-2xl font-sans max-w-3xl mx-auto">
        <span className="font-bold text-neutral-700 dark:text-neutral-200">
          {blurb}
        </span>
      </p>
      <img
        src="https://assets.aceternity.com/macbook.png"
        alt="Macbook mockup from Aceternity UI"
        height="500"
        width="500"
        className="md:w-1/2 md:h-1/2 h-full w-full mx-auto object-contain mt-8"
      />
    </div>
  );
};

const data = [
  {
    category: "AI Assistant",
    title: "Draft better replies with full context",
    content: (
      <PortalCardContent blurb="Portal360 AI helps your team respond faster—using the right client information." />
    ),
    src: "https://images.unsplash.com/photo-1593508512255-86ab42a8e620?q=80&w=3556&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    category: "Workflow Automation",
    title: "Turn conversations into action automatically",
    content: (
      <PortalCardContent blurb="From tasks to approvals, keep work moving without extra manual follow-ups." />
    ),
    src: "https://images.unsplash.com/photo-1531554694128-c4c6665f59c2?q=80&w=3387&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    category: "Unified Client Hub",
    title: "Chats, files, and history in one timeline",
    content: (
      <PortalCardContent blurb="Everything your team needs—connected, searchable, and easy to share." />
    ),
    src: "https://images.unsplash.com/photo-1713869791518-a770879e60dc?q=80&w=2333&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },

  {
    category: "Accounting Integrations",
    title: "Keep Xero (and others) in sync",
    content: (
      <PortalCardContent blurb="Connect key systems so data stays consistent across every workflow." />
    ),
    src: "https://images.unsplash.com/photo-1599202860130-f600f4948364?q=80&w=2515&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    category: "Secure Document Control",
    title: "Protected files, clear permissions",
    content: (
      <PortalCardContent blurb="Organised documents with the right access—so nothing important slips." />
    ),
    src: "https://images.unsplash.com/photo-1602081957921-9137a5d6eaee?q=80&w=2793&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    category: "Onboarding & Support",
    title: "Get started faster, with confidence",
    content: (
      <PortalCardContent blurb="Guided setup and practical help for your team from day one." />
    ),
    src: "https://images.unsplash.com/photo-1511984804822-e16ba72f5848?q=80&w=2048&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
];
