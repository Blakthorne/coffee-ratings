// The Coffee label (design/components/20-coffee-label.md): the coffee's name card on its
// own page, and its compact form at the top of the cup form.
import { countryName, labelOrOther, PROCESS_LABELS } from '../../domain/labels.ts';
import { showAverage, showRating } from '../../domain/rating.ts';
import { Icon } from '../../ui/kit.tsx';

export type LabelCoffee = {
  name: string;
  roasterName: string;
  country: string | null;
  region: string | null;
  process: string | null;
  processOther: string | null;
  verdictRating: number | null;
  buyAgain: string | null;
  wantToTry: number;
};

export function originLine(c: Pick<LabelCoffee, 'country' | 'region' | 'process' | 'processOther'>): string {
  return [countryName(c.country), c.region, labelOrOther(PROCESS_LABELS, c.process, c.processOther)]
    .filter(Boolean)
    .join(' · ');
}

function FigureDd(props: { value: string | null }) {
  if (props.value === null) {
    return (
      <dd data-empty>
        <span aria-hidden="true">&ndash;</span>
        <span class="kx-vh">None yet</span>
      </dd>
    );
  }
  return <dd>{props.value}</dd>;
}

export function CoffeeLabel(props: {
  coffee: LabelCoffee;
  figures: { bestRating: number | null; avgRating: number | null; cupCount: number };
  notes: string[];
}) {
  const { coffee, figures } = props;
  const origin = originLine(coffee);
  const rated = figures.bestRating !== null;
  return (
    <article class="kx-label">
      <div class="kx-label__frame">
        <p class="kx-label__roaster">{coffee.roasterName}</p>
        <span class="kx-label__rule" aria-hidden="true">
          <i />
        </span>
        <h1 class="kx-label__name">{coffee.name}</h1>
        {origin && <p class="kx-label__origin">{origin}</p>}
        {rated && (
          <dl class="kx-label__figures">
            <div>
              <dt>Best</dt>
              <FigureDd value={figures.bestRating === null ? null : showRating(figures.bestRating)} />
            </div>
            <div class="kx-label__verdict">
              <dt>Verdict</dt>
              <FigureDd value={coffee.verdictRating === null ? null : showRating(coffee.verdictRating)} />
            </div>
            <div>
              <dt>Average</dt>
              <FigureDd value={figures.avgRating === null ? null : showAverage(figures.avgRating)} />
            </div>
          </dl>
        )}
        {props.notes.length > 0 && <p class="kx-label__notes">{props.notes.join(' · ')}</p>}
        {coffee.buyAgain === 'yes' && (
          <p class="kx-label__mark kx-label__mark--yes">
            <Icon name="check" size="sm" />
            Buy again
          </p>
        )}
        {coffee.buyAgain === 'maybe' && <p class="kx-label__mark">Maybe buy again</p>}
        {coffee.buyAgain === 'no' && <p class="kx-label__mark">Not buying again</p>}
        {!coffee.buyAgain && coffee.wantToTry === 1 && figures.cupCount === 0 && (
          <p class="kx-label__mark">
            <Icon name="want" size="sm" />
            Want to try
          </p>
        )}
      </div>
    </article>
  );
}

export function CompactLabel(props: { roasterName: string; name: string; line: string }) {
  return (
    <article class="kx-label kx-label--compact">
      <div class="kx-label__frame">
        <p class="kx-label__roaster">{props.roasterName}</p>
        <p class="kx-label__name">{props.name}</p>
        {props.line && <p class="kx-label__origin">{props.line}</p>}
      </div>
    </article>
  );
}
