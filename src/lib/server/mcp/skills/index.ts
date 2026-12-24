import { memorySkillFiles, SkillsExtension } from '@modelcontextprotocol/server/ext/skills';
import barista from './barista/SKILL.md?raw';

export const skills = await SkillsExtension.load(
	memorySkillFiles({ 'barista/SKILL.md': barista }),
	{ strict: true }
);
