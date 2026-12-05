import { aiTools } from './aiTools';

// Tools shown under "Tools" in the prompt shelf. Chosen by capability (image, video, text, design),
// from the site's aiTools directory plus a few official sites for tools the prompts recommend.
export type ShelfTool = { name: string; url: string; note: string; google?: boolean };
type Cap = 'image' | 'video' | 'text' | 'design';

const fromDir = (id: string, note: string): ShelfTool | null => {
  const t = aiTools.find(x => x.id === id);
  return t ? { name: t.name, url: t.officialUrl, note, google: /google|gemini/i.test(t.name) } : null;
};
const extra: Record<string, ShelfTool> = {
  gemini_image: { name: 'Gemini (Nano Banana)', url: 'https://gemini.google.com', note: 'Google image generation and editing', google: true },
  flow: { name: 'Google Flow (Veo)', url: 'https://flow.google.com', note: 'Google video and image studio', google: true },
  veo: { name: 'Veo', url: 'https://deepmind.google/models/veo/', note: 'Google video model', google: true },
  sora: { name: 'Sora', url: 'https://sora.com', note: 'OpenAI video' },
  kling: { name: 'Kling', url: 'https://kling.ai', note: 'Video generation' },
  luma: { name: 'Luma', url: 'https://lumalabs.ai', note: 'Video generation' },
  pika: { name: 'Pika', url: 'https://pika.art', note: 'Video generation' },
  firefly: { name: 'Adobe Firefly', url: 'https://firefly.adobe.com', note: 'Image generation' },
  ideogram: { name: 'Ideogram', url: 'https://ideogram.ai', note: 'Image generation with text' },
  blender: { name: 'Blender', url: 'https://www.blender.org', note: '3D and animation software' },
  aftereffects: { name: 'After Effects', url: 'https://www.adobe.com/products/aftereffects.html', note: 'Motion graphics software' },
  figma: { name: 'Figma', url: 'https://www.figma.com', note: 'Interface and product design' },
};
const dir = (id: string, note: string) => fromDir(id, note);

// How a recommended tool name from a prompt maps to its own site.
const recommendedMap: Record<string, () => ShelfTool | null> = {
  'GPT Image': () => ({ name: 'GPT Image (ChatGPT)', url: 'https://chatgpt.com', note: 'OpenAI image generation' }),
  'Midjourney': () => dir('midjourney', 'Image generation'),
  'Nano Banana': () => extra.gemini_image,
  'Runway': () => dir('runway', 'Video and image generation'),
  'Blender': () => extra.blender,
  'Kling': () => extra.kling,
  'Sora': () => extra.sora,
  'Veo': () => extra.veo,
  'ChatGPT': () => dir('chatgpt', 'Text, data and image'),
  'Claude': () => dir('claude', 'Text and analysis'),
  'Gemini': () => dir('gemini', 'Google text and analysis'),
  'After Effects': () => extra.aftereffects,
};
const capTools: Record<Cap, (ShelfTool | null)[]> = {
  image: [dir('midjourney', 'Image generation'), dir('chatgpt', 'Image generation in ChatGPT'), extra.gemini_image, extra.firefly, extra.ideogram, dir('runway', 'Image and video'), dir('canva', 'Design and image')],
  video: [dir('runway', 'Video generation'), extra.veo, extra.flow, extra.kling, extra.sora, extra.luma, extra.pika],
  text: [dir('chatgpt', 'Writing and analysis'), dir('claude', 'Writing and analysis'), dir('gemini', 'Google writing and analysis'), dir('perplexity', 'Research with sources'), dir('notion', 'Notes and docs')],
  design: [extra.figma, dir('canva', 'Design'), dir('gamma', 'Presentations'), dir('pitch', 'Pitch decks'), dir('google-slides', 'Google Slides and Gemini'), dir('midjourney', 'Image generation'), extra.gemini_image],
};
const capOf: Record<string, Cap> = { photography: 'image', product: 'image', lighting: 'image', art: 'image', video: 'video', motion: 'video', business: 'text', design: 'design' };

export function toolsForPrompt(category: string, recommended: string[]): { recommended: ShelfTool[]; more: ShelfTool[]; capability: Cap } {
  const capability = capOf[category] || 'image';
  const seen = new Set<string>();
  const rec: ShelfTool[] = [];
  for (const name of recommended || []) {
    const tool = recommendedMap[name]?.();
    if (tool && !seen.has(tool.url)) { seen.add(tool.url); rec.push(tool); }
  }
  const more: ShelfTool[] = [];
  for (const tool of capTools[capability]) if (tool && !seen.has(tool.url)) { seen.add(tool.url); more.push(tool); }
  return { recommended: rec, more, capability };
}
