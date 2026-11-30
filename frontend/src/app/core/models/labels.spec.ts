import { EXPERIENCE_LEVEL_GROUPS, EXPERIENCE_LEVEL_LABELS } from './labels';

describe('EXPERIENCE_LEVEL_GROUPS', () => {
  it('lists every level exactly once, with its label', () => {
    const grouped = EXPERIENCE_LEVEL_GROUPS.flatMap((g) => g.options.map((o) => o.value));

    expect(grouped.sort()).toEqual(Object.keys(EXPERIENCE_LEVEL_LABELS).sort());
    for (const option of EXPERIENCE_LEVEL_GROUPS.flatMap((g) => g.options)) {
      expect(option.label).toBe(EXPERIENCE_LEVEL_LABELS[option.value]);
    }
  });

  it('offers position-based levels used by most professions', () => {
    const byPosition = EXPERIENCE_LEVEL_GROUPS.find((g) => g.label === 'Por cargo')!.options.map((o) => o.label);

    expect(byPosition).toEqual(expect.arrayContaining(['Auxiliar', 'Assistente', 'Técnico', 'Analista']));
  });
});
