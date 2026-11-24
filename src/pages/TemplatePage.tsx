import { useMemo } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';

import { latestItems } from '../components/fitness/records';
import { TemplateForm } from '../components/fitness/TemplateForm';
import { useFlow } from '../components/layout/flowContext';
import { LibraryItemPage } from '../components/layout/LibraryItemPage';
import { STORED } from '../hooks/stored';
import { useListQuery } from '../hooks/useQuery';
import { useGoBack } from '../routing/navigation';
import { PATHS } from '../routing/paths';
import { templatePath } from '../routing/recipes';

/** What the page is opened with: a new favorite can start as a copy. */
interface TemplateState {
  copyOf?: number;
}

/**
 * /fitness/session/:templateId: a favorite session to edit, or "new" to
 * write one, maybe as a copy of another. Slides in over the fitness page,
 * like a library meal.
 */
export default function TemplatePage() {
  // A copy opens on the same route: the page starts again for it.
  return <TemplateScreen key={useLocation().key} />;
}

function TemplateScreen() {
  const { templateId = '' } = useParams();
  const state = useLocation().state as TemplateState | null;
  const navigate = useNavigate();
  const flow = useFlow();
  const templates = useListQuery(STORED.templates);
  const exercises = useListQuery(STORED.exercises);
  const workouts = useListQuery(STORED.workouts);
  const latest = useMemo(() => latestItems(workouts.items), [workouts.items]);
  const backToFitness = useGoBack(PATHS.fitness);
  const close = () => flow.close(backToFitness);
  const copyOf =
    (templateId === 'new' &&
      templates.items.find(({ id }) => id === state?.copyOf)) ||
    null;

  return (
    <LibraryItemPage
      id={templateId}
      items={templates.items}
      isReady={!templates.isLoading && !exercises.isLoading}
      hasError={templates.hasError || exercises.hasError}
      title="Séance"
      subtitle="Séance favorite"
      loadError="Impossible de charger la séance. Réessayez."
      gone="Cette séance n'existe plus."
      onClose={close}
    >
      {(opened) => (
        <TemplateForm
          template={opened}
          copyOf={copyOf}
          exercises={exercises.items}
          latest={latest}
          onClose={close}
          onCopy={() =>
            void navigate(templatePath('new'), {
              state: { copyOf: opened?.id } satisfies TemplateState,
            })
          }
          onDone={close}
        />
      )}
    </LibraryItemPage>
  );
}
