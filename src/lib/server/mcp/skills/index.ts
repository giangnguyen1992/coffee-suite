import { memorySkillFiles, SkillsExtension } from '@modelcontextprotocol/server/ext/skills';
import barista from './barista/SKILL.md?raw';
import bohneAnlegen from './bohne-anlegen/SKILL.md?raw';

export const skills = await SkillsExtension.load(
	memorySkillFiles({ 'barista/SKILL.md': barista, 'bohne-anlegen/SKILL.md': bohneAnlegen }),
	{ strict: true }
);
