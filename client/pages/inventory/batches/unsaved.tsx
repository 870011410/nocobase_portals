import {
  NavigationGuardContext,
  type NavigationGuard,
} from '@nocobase/app-client';
import { useTranslation } from '@nocobase/i18n/client';
import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
} from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '#components/ui/alert-dialog';

/**
 * Asks before leaving a page that holds input nobody saved yet. The same
 * question covers a link, the browser's back gesture and a reload, and the page
 * keeps its input while the question is open. A test or preview without the
 * application's navigation boundary simply renders nothing.
 */
export function UnsavedChangesQuestion({
  dirty,
}: {
  readonly dirty: boolean;
}): ReactElement | null {
  const { t } = useTranslation();
  const guards = useContext(NavigationGuardContext);
  const dirtyRef = useRef(dirty);
  useLayoutEffect(() => {
    dirtyRef.current = dirty;
  });
  const [asking, setAsking] = useState(false);
  const promptRef = useRef<{
    readonly promise: Promise<boolean>;
    readonly resolve: (discard: boolean) => void;
  } | null>(null);
  useLayoutEffect(() => {
    if (!guards) return;
    const decide: NavigationGuard = () => {
      if (!dirtyRef.current) return true;
      if (promptRef.current) return promptRef.current.promise;
      let resolve!: (discard: boolean) => void;
      const promise = new Promise<boolean>((done) => {
        resolve = done;
      });
      promptRef.current = { promise, resolve };
      setAsking(true);
      return promise;
    };
    guards.add(decide);
    return () => {
      guards.delete(decide);
    };
  }, [guards]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent): void => {
      if (dirtyRef.current) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
      promptRef.current?.resolve(false);
      promptRef.current = null;
    };
  }, []);
  function answer(discard: boolean): void {
    promptRef.current?.resolve(discard);
    promptRef.current = null;
    setAsking(false);
  }
  if (!guards) return null;
  return (
    <AlertDialog
      open={asking}
      onOpenChange={(open) => {
        if (!open) answer(false);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t('inventory.batches.discardTitle')}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t('inventory.batches.discardDescription')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>
            {t('inventory.batches.keepEditing')}
          </AlertDialogCancel>
          <AlertDialogAction variant='destructive' onClick={() => answer(true)}>
            {t('inventory.batches.discard')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
