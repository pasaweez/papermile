import { Button } from '@/components/ui/button';
import { PAPERS, SETS, type PaperName, type SetName } from '@/engine/palette';
import type { Look } from '@/engine/types';

const HEIGHTS = [28, 23, 19, 16, 14];
const PAPER_COLOR: Record<PaperName, string> = {
  white: 'bg-paper-white',
  black: 'bg-paper-black',
};
const GROUP = 'flex flex-wrap justify-center';

export function LookPicker({
  look,
  hasRoute,
  onChange,
}: {
  look: Look;
  hasRoute: boolean;
  onChange: (look: Look) => void;
}) {
  return (
    <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
      <fieldset aria-label="Pastels" className={GROUP}>
        {(Object.keys(SETS) as SetName[]).map((set) => (
          <Button
            key={set}
            variant="swatch"
            aria-label={set}
            aria-pressed={look.set === set}
            onClick={() => onChange({ ...look, set })}
          >
            {SETS[set].map((color, i) => (
              <i
                key={color}
                className="w-1.5 rounded-xs"
                style={{ background: color, height: HEIGHTS[i] }}
              />
            ))}
          </Button>
        ))}
      </fieldset>
      <fieldset aria-label="Paper" className={GROUP}>
        {(Object.keys(PAPERS) as PaperName[]).map((paper) => (
          <Button
            key={paper}
            variant="swatch"
            aria-label={`${paper} paper`}
            aria-pressed={look.paper === paper}
            onClick={() => onChange({ ...look, paper })}
          >
            <i
              className={`h-[26px] w-[22px] shadow-[0_1px_3px_#0005] ${PAPER_COLOR[paper]}`}
            />
          </Button>
        ))}
      </fieldset>
      {hasRoute && (
        <Button
          className="aria-[pressed=false]:line-through"
          aria-pressed={look.map}
          onClick={() => onChange({ ...look, map: !look.map })}
        >
          map
        </Button>
      )}
    </div>
  );
}
