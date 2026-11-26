import { Eraser, MessageCircleQuestion, Zap } from "lucide-react";
import { Panel, PanelTitle } from "@/components/ui/Panel";

const STEPS = [
  {
    icon: Eraser,
    title: "Look",
    text: "A famous logo appears, with big chunks rubbed out by an eraser.",
    tint: "text-lime",
  },
  {
    icon: MessageCircleQuestion,
    title: "Guess",
    text: "Type the brand in chat. Stuck? The eraser marks fade and letters show up as time runs out.",
    tint: "text-aqua",
  },
  { icon: Zap, title: "Score", text: "Faster guesses earn more. First to get it gets a bonus.", tint: "text-hot" },
];

export function HowToPlay() {
  return (
    <Panel className="p-6">
      <PanelTitle className="mb-4">How it works</PanelTitle>
      <ol className="grid gap-3 sm:grid-cols-3">
        {STEPS.map(({ icon: Icon, title, text, tint }) => (
          <li key={title} className="rounded-2xl bg-white/5 p-4">
            <Icon className={`mb-2 size-6 ${tint}`} />
            <h3 className="font-display font-bold">{title}</h3>
            <p className="text-sm text-white/60">{text}</p>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
