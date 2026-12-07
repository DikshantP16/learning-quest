"use client";

import { useState } from "react";

const items = [
  ["What is Learning Quest?", "A personal tracker for turning a goal into tracks, modules, and steps you can check off. It shows completion progress and can create read-only snapshot links."],
  ["Is Learning Quest free?", "There is no payment or billing flow in this version. Any price shown on this page is an illustrative reference only."],
  ["How do learning tracks work?", "A track groups a goal into modules and individual steps. Mark steps complete to update track and module progress."],
  ["Can I create my own learning track?", "Yes. Start with a blank track or use the AI prompt flow, then validate and import the JSON response."],
  ["Can I track multiple learning goals?", "Yes. Your account can hold multiple tracks and you can switch between them from your workspace."],
  ["How does XP and progression work?", "XP, levels, streaks, and rewards are product concepts—not active features. Current progress is based on completed steps."],
  ["Can I track my study sessions?", "Not yet. There is no study timer or session history in the current app."],
  ["Can I share my learning progress?", "Yes. Create a snapshot link for a track. Anyone with the link can view it without logging in; it is read-only."],
  ["Do I need a credit card?", "No. There is no payment or billing flow in the current app."],
];

export function LandingFaq() {
  const [open, setOpen] = useState<number | null>(null);
  return <div className="faq-list">{items.map(([question, answer], index) => <article className={`faq-item ${open === index ? "is-open" : ""}`} key={question}>
    <h3><button className="faq-question" type="button" aria-expanded={open === index} aria-controls={`faq-answer-${index}`} onClick={() => setOpen(open === index ? null : index)}><span>{question}</span><i aria-hidden="true">{open === index ? "−" : "+"}</i></button></h3>
    {open === index && <div className="faq-answer" id={`faq-answer-${index}`} role="region" aria-label={question}><p>{answer}</p></div>}
  </article>)}</div>;
}
