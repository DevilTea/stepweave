// Keep property-escape grammar construction inside the selected factory.
// String.raw calls at module scope otherwise survive selective imports.
export function structuralPattern(): RegExp {
	const VS16 = String.raw`\u{FE0F}`
	const ZWJ = String.raw`\u{200D}`
	const COMBINING_KEYCAP = String.raw`\u{20E3}`
	const TAG_SPEC = String.raw`[\u{E0020}-\u{E007E}]`
	const TAG_TERM = String.raw`\u{E007F}`
	const KEYCAP_BASE = String.raw`[#*0-9]`
	const EMOJI = String.raw`\p{Emoji}`
	const EMOJI_PRESENTATION = String.raw`\p{Emoji_Presentation}`
	const EMOJI_COMPONENT = String.raw`\p{Emoji_Component}`
	const EMOJI_MODIFIER = String.raw`\p{Emoji_Modifier}`
	const EMOJI_MODIFIER_BASE = String.raw`\p{Emoji_Modifier_Base}`
	const REGIONAL_INDICATOR = String.raw`\p{RI}`

	/** ED-14c emoji_keycap_sequence. */
	const keycapSequence = `${KEYCAP_BASE}${VS16}${COMBINING_KEYCAP}`
	/** ED-14 emoji_flag_sequence: exactly two regional indicators. */
	const flagSequence = `${REGIONAL_INDICATOR}{2}`
	/** ED-13 emoji_modifier_sequence: a base and a skin tone, with no VS16 between them. */
	const modifierSequence = `${EMOJI_MODIFIER_BASE}${EMOJI_MODIFIER}`
	/**
	 * ED-9a emoji_presentation_sequence: an emoji character made emoji-presenting by
	 * VS16, narrowed by departure 2 below — the base may not be an `Emoji_Component`
	 * unless it is a keycap base.
	 */
	const presentationSequence = `(?:${KEYCAP_BASE}|(?!${EMOJI_COMPONENT})${EMOJI})${VS16}`

	// ED-15a emoji_zwj_element, narrowed by departures 1, 3, 4, and 5 to a modifier
	// sequence, a presentation sequence, or a bare emoji-presentation character that
	// is neither a regional indicator nor a skin-tone modifier. Each of those two has
	// one defined position of its own — a flag pair and a modifier sequence — so
	// neither is an element here.
	const zwjElement = `(?:${modifierSequence}|${presentationSequence}|(?![${REGIONAL_INDICATOR}${EMOJI_MODIFIER}])${EMOJI_PRESENTATION})`
	// The same, minus every bare `Emoji_Component` (departure 6). A component is only
	// meaningful inside a longer sequence, so it may neither open one nor stand as
	// one: this is what rejects a lone `🏽`, a lone `🦰`, and a lone `🇦`.
	const leadElement = `(?:${modifierSequence}|${presentationSequence}|(?!${EMOJI_COMPONENT})${EMOJI_PRESENTATION})`

	// ED-14a emoji_tag_sequence and ED-16 emoji_zwj_sequence share their first
	// element, so they are one alternative behind a common prefix. ED-16's `+` folds
	// to `*` because zero joiners leaves the lead element, which is already an
	// ED-15 emoji_core_sequence and so an ED-17 emoji_sequence on its own.
	//
	// Factor the common lead to avoid ambiguous tag and ZWJ prefixes.
	const emojiSequence = `(?:${keycapSequence}|${flagSequence}|${leadElement}(?:${TAG_SPEC}+${TAG_TERM}|(?:${ZWJ}${zwjElement})*))`
	return new RegExp(`^${emojiSequence}+$`, 'u')
}
