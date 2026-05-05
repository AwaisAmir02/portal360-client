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
        Portal 360, built to keep everything in sync
      </h2>
      <p className="max-w-3xl pl-4 mx-auto mt-4 text-base md:text-lg text-neutral-600 dark:text-neutral-400 font-sans">
        Client communications, documents, workflows, and compliance — connected in one intelligent platform.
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
        alt="Product preview artwork"
        height="500"
        width="500"
        className="md:w-1/2 md:h-1/2 h-full w-full mx-auto object-contain mt-8"
      />
    </div>
  );
};

const data = [
  {
    category: "Communication Centre",
    title: "Consolidated mailbox, live chat & secure client portal",
    content: (
      <PortalCardContent blurb="All conversations are linked to client records. Portal 360 works seamlessly with Microsoft 365 and Google Workspace — live." />
    ),
    src: "https://images.unsplash.com/photo-1593508512255-86ab42a8e620?q=80&w=3556&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    category: "Productivity Centre",
    title: "Task management, timesheets & custom workflows",
    content: (
      <PortalCardContent blurb="Build workflows that match how your practice actually works. Set up custom workflows for each individual client." />
    ),
    src: "https://images.unsplash.com/photo-1531554694128-c4c6665f59c2?q=80&w=3387&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    category: "CRM & Client Onboarding",
    title: "Complete client history, automated onboarding & integrated AML",
    content: (
      <PortalCardContent blurb="A CRM designed for professional practices. Automated onboarding and integrated AML for a faster, compliant setup." />
    ),
    src: "https://images.unsplash.com/photo-1713869791518-a770879e60dc?q=80&w=2333&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    category: "Entity & File Management",
    title: "Single place for entity management & centralised document storage",
    content: (
      <PortalCardContent blurb="Manage shareholding and directors, track lodgments, and export entity data with one click. Files linked to clients and jobs." />
    ),
    src: "https://images.unsplash.com/photo-1599202860130-f600f4948364?q=80&w=2515&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    category: "Client Approvals & eSignatures",
    title: "Fast approvals, reduced follow-ups",
    content: (
      <PortalCardContent blurb="Clients approve and sign via web or mobile app. Secure, stored records for every signature collected." />
    ),
    src: "https://images.unsplash.com/photo-1602081957921-9137a5d6eaee?q=80&w=2793&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    category: "Mobile Access",
    title: "Work anytime, anywhere — Android & iOS",
    content: (
      <PortalCardContent blurb="Access clients on the go, communicate instantly, and manage tasks and approvals from your mobile device." />
    ),
    src: "https://images.unsplash.com/photo-1511984804822-e16ba72f5848?q=80&w=2048&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
];
