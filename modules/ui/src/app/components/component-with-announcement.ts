import { LiveAnnouncer } from '@angular/cdk/a11y';
import { FocusManagerService } from '../services/focus-manager.service';
import { takeUntil, timer } from 'rxjs';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Constructor<T = object> = new (...args: any[]) => T;

export function ComponentWithAnnouncement<T extends Constructor>(base: T) {
  return class extends base {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    constructor(...args: any[]) {
      const [dialogRef, title, liveAnnouncer, focusService] = args;
      super(...args);

      this.focusService = focusService;

      // Skip a dialog that starts closing before it has opened. Without
      // animations (e.g. prefers-reduced-motion), `afterOpened` fires in a
      // microtask, which can run once the dialog is already gone.
      dialogRef
        .afterOpened()
        .pipe(takeUntil(dialogRef.beforeClosed()))
        .subscribe(() => {
          (liveAnnouncer as LiveAnnouncer).clear();
          (liveAnnouncer as LiveAnnouncer)
            .announce(title, 'assertive')
            .then(() => {
              timer(200).subscribe(() => {
                this.focusService.focusFirstElementInContainer();
              });
            });
        });

      dialogRef.beforeClosed().subscribe(() => {
        (liveAnnouncer as LiveAnnouncer).clear();
      });
    }

    focusService!: FocusManagerService;
  };
}
