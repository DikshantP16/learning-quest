import { z } from "zod";
import type { PublicShare } from "./types";

const shareSchema = z.object({
  version: z.literal(1),
  title: z.string().min(1).max(200),
  subtitle: z.string().max(500).default(""),
  description: z.string().max(2000).default(""),
  owner: z.string().max(100).default("Learning Quest member"),
  username: z.string().max(40).default(""),
  avatarUrl: z.string().url().nullable().optional(),
  avatarPath: z.string().max(500).nullable().optional(),
  avatar: z.string().max(12000).optional(),
  createdAt: z.string().max(80),
  modules: z.array(z.object({
    title: z.string().min(1).max(200),
    topics: z.array(z.string().max(500)).default([]),
    questions: z.array(z.string().max(1000)).default([]),
    tasks: z.array(z.object({
      title: z.string().min(1).max(500),
      done: z.boolean(),
      completedAt: z.string().max(80).nullable().optional(),
    })).max(300),
  })).max(40),
  challenges: z.array(z.object({
    title: z.string().min(1).max(500), done: z.boolean(), type: z.string().max(80).default("Challenge"),
  })).max(100).default([]),
});

export function decodeLegacyShare(encoded: string): PublicShare | null {
  if (!encoded || encoded.length > 1_000_000) return null;
  try {
    const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Buffer.from(base64, "base64");
    const value: unknown = JSON.parse(new TextDecoder().decode(bytes));
    const parsed = shareSchema.safeParse(value);
    if (!parsed.success) return null;
    const data = parsed.data;
    let avatarUrl = data.avatarUrl || null;
    if (data.avatar && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(data.avatar)) avatarUrl = data.avatar;
    return {
      version: 1, title: data.title, subtitle: data.subtitle, description: data.description,
      owner: data.owner, username: data.username, avatarUrl, createdAt: data.createdAt,
      modules: data.modules, challenges: data.challenges,
    };
  } catch {
    return null;
  }
}

export function parsePublicShare(value: unknown): PublicShare | null {
  const parsed = shareSchema.safeParse(value);
  if (!parsed.success) return null;
  return {
    version: 1,
    title: parsed.data.title,
    subtitle: parsed.data.subtitle,
    description: parsed.data.description,
    owner: parsed.data.owner,
    username: parsed.data.username,
    avatarUrl: parsed.data.avatarUrl || (parsed.data.avatar && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(parsed.data.avatar) ? parsed.data.avatar : null),
    createdAt: parsed.data.createdAt,
    modules: parsed.data.modules,
    challenges: parsed.data.challenges,
  };
}
