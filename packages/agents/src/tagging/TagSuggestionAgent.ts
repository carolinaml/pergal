export type TagSuggestion = {
  label: string;
  confidence: number;
};

export function suggestTags(): TagSuggestion[] {
  return [
    { label: 'travel', confidence: 0.82 },
    { label: 'friends', confidence: 0.77 }
  ];
}
