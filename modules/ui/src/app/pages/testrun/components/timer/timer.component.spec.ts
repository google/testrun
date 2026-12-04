/**
 * Copyright 2023 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
import {
  ComponentFixture,
  discardPeriodicTasks,
  fakeAsync,
  TestBed,
  tick,
} from '@angular/core/testing';
import { LiveAnnouncer } from '@angular/cdk/a11y';
import { TimerComponent } from './timer.component';
import {
  MONITORING_TIMER_STORAGE_KEY,
  MonitoringTimerService,
  TimerSessionData,
} from '../../../../services/monitoring-timer.service';

/** Text a screen reader reads inside `element`, skipping `aria-hidden` subtrees. */
function readableText(element: Element): string {
  const parts: string[] = [];
  element.childNodes.forEach(node => {
    if (node.nodeType === Node.TEXT_NODE) {
      parts.push(node.textContent ?? '');
    } else if (
      node instanceof Element &&
      node.getAttribute('aria-hidden') !== 'true'
    ) {
      parts.push(readableText(node));
    }
  });
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

/** Elements under `root` whose own text includes `text`, skipping scripts and styles. */
function elementsWithText(root: Element, text: string): Element[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const elements: Element[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (
      parent &&
      !['SCRIPT', 'STYLE'].includes(parent.tagName) &&
      node.textContent?.includes(text)
    ) {
      elements.push(parent);
    }
  }
  return elements;
}

function clearStoredTimerSession(): void {
  localStorage.removeItem(MONITORING_TIMER_STORAGE_KEY);
  sessionStorage.removeItem(MONITORING_TIMER_STORAGE_KEY);
}

describe('TimerComponent', () => {
  let component: TimerComponent;
  let fixture: ComponentFixture<TimerComponent>;
  let compiled: HTMLElement;
  let liveAnnouncerSpy: jasmine.SpyObj<LiveAnnouncer>;

  beforeEach(() => {
    clearStoredTimerSession();
    liveAnnouncerSpy = jasmine.createSpyObj('LiveAnnouncer', ['announce']);

    TestBed.configureTestingModule({
      imports: [TimerComponent],
      providers: [{ provide: LiveAnnouncer, useValue: liveAnnouncerSpy }],
    });

    fixture = TestBed.createComponent(TimerComponent);
    component = fixture.componentInstance;
    compiled = fixture.nativeElement;
  });

  afterEach(() => {
    component.ngOnDestroy();
    clearStoredTimerSession();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Initialization and Inputs', () => {
    it('should set totalDuration from duration input on init', () => {
      component.duration = 180;
      component.ngOnInit();
      expect(component.totalDuration).toBe(180);
    });

    it('should set totalDuration to NaN when duration input is undefined', () => {
      component.duration = undefined;
      component.ngOnInit();
      expect(component.totalDuration).toBeNaN();
    });
  });

  describe('Progress and Formatting', () => {
    it('should return progressFraction 0 when totalDuration is 0 or negative', () => {
      component.totalDuration = 0;
      component.remainingSeconds = 0;
      expect(component.progressFraction).toBe(0);

      component.totalDuration = -10;
      expect(component.progressFraction).toBe(0);
    });

    it('should calculate progressFraction and strokeDashoffset correctly', () => {
      component.totalDuration = 100;
      component.remainingSeconds = 50;
      expect(component.progressFraction).toBe(0.5);
      expect(component.strokeDashoffset).toBeCloseTo(
        component.circleCircumference * 0.5,
        1
      );

      component.remainingSeconds = 0;
      expect(component.progressFraction).toBe(1);
      expect(component.strokeDashoffset).toBeCloseTo(0, 1);
    });

    it('should format time with zero padding for minutes and seconds', () => {
      component.remainingSeconds = 305;
      expect(component.formattedTime).toBe('05:05');

      component.remainingSeconds = 59;
      expect(component.formattedTime).toBe('00:59');

      component.remainingSeconds = 0;
      expect(component.formattedTime).toBe('00:00');
    });

    it('should format remainingTimeText correctly for singular and plural', () => {
      component.remainingSeconds = 61;
      expect(component.remainingTimeText).toBe(
        'Remaining monitoring time: 1 minute 1 second'
      );

      component.remainingSeconds = 122;
      expect(component.remainingTimeText).toBe(
        'Remaining monitoring time: 2 minutes 2 seconds'
      );

      component.remainingSeconds = 45;
      expect(component.remainingTimeText).toBe(
        'Remaining monitoring time: 45 seconds'
      );
    });
  });

  describe('Countdown and Ticking', () => {
    it('should count down each second and expire when reaching 0', fakeAsync(() => {
      component.duration = 3;

      component.ngOnInit();
      expect(component.remainingSeconds).toBe(3);

      tick(1000);
      expect(component.remainingSeconds).toBe(2);

      tick(1000);
      expect(component.remainingSeconds).toBe(1);

      tick(1000);
      expect(component.remainingSeconds).toBe(0);
      expect(component.isExpired).toBeTrue();
      expect(liveAnnouncerSpy.announce).toHaveBeenCalledWith(
        'Monitoring period completed',
        'polite'
      );
    }));

    it('should expire immediately if totalDuration is <= 0 on startTimer', () => {
      component.totalDuration = 0;

      component.startTimer();
      expect(component.isExpired).toBeTrue();
    });

    it('should tick decrement remainingSeconds when endTime is null', () => {
      component['endTime'] = null;
      component.remainingSeconds = 5;
      component.tick();
      expect(component.remainingSeconds).toBe(4);

      component.remainingSeconds = 0;
      component.tick();
      expect(component.remainingSeconds).toBe(0);
    });

    it('should tick decrement remainingSeconds when Date.now matches remainingSeconds', () => {
      component.remainingSeconds = 10;
      component['endTime'] = Date.now() + 10000;
      component.tick();
      expect(component.remainingSeconds).toBe(9);
    });

    it('should stop timer and unsubscribe on stopTimer', () => {
      component.duration = 300;
      component.startTimer();
      expect(component['timerSubscription']).toBeDefined();

      component.stopTimer();
      expect(component['timerSubscription']).toBeUndefined();
    });
  });

  describe('Audio announcements (LiveAnnouncer)', () => {
    it('should announce start of monitoring initially', () => {
      component.totalDuration = 300;
      component.startTimer();

      expect(liveAnnouncerSpy.announce).toHaveBeenCalledWith(
        jasmine.stringMatching(/Monitoring started\. 5 minutes remaining\./i),
        'polite'
      );
    });

    it('should handle periodic announcements for 30s, 10s, 60s, and 120s', () => {
      liveAnnouncerSpy.announce.calls.reset();

      // Remaining <= 0 does nothing
      component['handlePeriodicAnnouncements'](0);
      expect(liveAnnouncerSpy.announce).not.toHaveBeenCalled();

      // 30 seconds
      component['lastAnnouncedInterval'] = -1;
      component['handlePeriodicAnnouncements'](30);
      expect(liveAnnouncerSpy.announce).toHaveBeenCalledWith(
        '30 seconds remaining',
        'polite'
      );

      // Re-announcing 30 when already announced does nothing
      liveAnnouncerSpy.announce.calls.reset();
      component['handlePeriodicAnnouncements'](30);
      expect(liveAnnouncerSpy.announce).not.toHaveBeenCalled();

      // 10 seconds
      component['handlePeriodicAnnouncements'](10);
      expect(liveAnnouncerSpy.announce).toHaveBeenCalledWith(
        '10 seconds remaining',
        'polite'
      );

      // 60 seconds (1 minute remaining)
      component['handlePeriodicAnnouncements'](60);
      expect(liveAnnouncerSpy.announce).toHaveBeenCalledWith(
        '1 minute remaining',
        'polite'
      );

      // 120 seconds (2 minutes remaining)
      component['handlePeriodicAnnouncements'](120);
      expect(liveAnnouncerSpy.announce).toHaveBeenCalledWith(
        '2 minutes remaining',
        'polite'
      );
    });

    it('should not fail announceText if liveAnnouncer is not present', () => {
      (
        component as unknown as { liveAnnouncer: LiveAnnouncer | null }
      ).liveAnnouncer = null;
      expect(() =>
        component['announceText']('test announcement')
      ).not.toThrow();
    });
  });

  describe('Session Storage Handling via Spies (No Direct Storage Write)', () => {
    it('should resume existing session if not expired', () => {
      const now = Date.now();
      const mockSession: TimerSessionData = {
        startTime: now - 30000,
        endTime: now + 70000,
        duration: 100,
      };

      spyOn(localStorage, 'getItem').and.returnValue(
        JSON.stringify(mockSession)
      );

      component.startTimer();

      expect(component.totalDuration).toBe(100);
      expect(component.remainingSeconds).toBeGreaterThan(0);
    });

    it('should save session data to localStorage and sessionStorage when starting fresh countdown', () => {
      const localSpy = spyOn(localStorage, 'setItem');
      const sessionSpy = spyOn(sessionStorage, 'setItem');
      spyOn(localStorage, 'getItem').and.returnValue(null);
      spyOn(sessionStorage, 'getItem').and.returnValue(null);

      component.totalDuration = 100;
      component.startTimer();

      expect(localSpy).toHaveBeenCalledWith(
        MONITORING_TIMER_STORAGE_KEY,
        jasmine.stringMatching(/"duration":100/)
      );
      expect(sessionSpy).toHaveBeenCalledWith(
        MONITORING_TIMER_STORAGE_KEY,
        jasmine.stringMatching(/"duration":100/)
      );
    });

    it('should clear stored session when handleExpire is called', () => {
      const localRemoveSpy = spyOn(localStorage, 'removeItem');
      const sessionRemoveSpy = spyOn(sessionStorage, 'removeItem');

      component['handleExpire']();

      expect(localRemoveSpy).toHaveBeenCalledWith(MONITORING_TIMER_STORAGE_KEY);
      expect(sessionRemoveSpy).toHaveBeenCalledWith(
        MONITORING_TIMER_STORAGE_KEY
      );
    });
  });

  describe('DOM Elements and Styling', () => {
    it('should render the circular SVG with 2 layers and "time remaining" label', fakeAsync(() => {
      component.duration = 300;
      component.ngOnInit();
      fixture.detectChanges();

      const timerWidget = compiled.querySelector('#monitoring-countdown-timer');
      expect(timerWidget).not.toBeNull();

      const svg = compiled.querySelector('.timer-circle-svg');
      expect(svg).not.toBeNull();

      const bgLayer = compiled.querySelector('.timer-circle-layer-bg');
      expect(bgLayer).not.toBeNull();

      const progressLayer = compiled.querySelector(
        '.timer-circle-layer-progress'
      );
      expect(progressLayer).not.toBeNull();

      const timeValue = compiled.querySelector('#monitoring-timer-value');
      expect(timeValue?.textContent?.trim()).toBe('05:00');

      const label = compiled.querySelector('.timer-label');
      expect(label?.textContent?.trim()).toBe('time remaining');
    }));

    it('should hide timer widget when expired or remainingSeconds is 0', fakeAsync(() => {
      component.duration = 1;
      component.ngOnInit();
      fixture.detectChanges();

      expect(
        compiled.querySelector('#monitoring-countdown-timer')
      ).not.toBeNull();

      tick(1000);
      fixture.detectChanges();

      expect(compiled.querySelector('#monitoring-countdown-timer')).toBeNull();
    }));
  });

  describe('Screen reader semantics', () => {
    beforeEach(() => {
      clearStoredTimerSession();
      fixture.componentRef.setInput('duration', 300);
    });

    /** Starts monitoring (call inside `fakeAsync`) and returns the timer. */
    function startMonitoring(): HTMLElement {
      fixture.detectChanges();
      return compiled.querySelector('[role="timer"]') as HTMLElement;
    }

    it('should not mask the timer content with a per-second aria-label', fakeAsync(() => {
      const timer = startMonitoring();
      expect(timer.hasAttribute('aria-label')).toBeFalse();

      tick(1000);
      fixture.detectChanges();

      expect(timer.hasAttribute('aria-label')).toBeFalse();
      discardPeriodicTasks();
    }));

    it('should expose the remaining time as text read on demand, not announced each second', fakeAsync(() => {
      const timer = startMonitoring();
      const [remainingTime] = elementsWithText(
        timer,
        'Remaining monitoring time'
      );

      expect(readableText(timer)).toBe(
        'Remaining monitoring time: 5 minutes 0 seconds'
      );
      expect(remainingTime?.closest('[aria-live]')).toBe(timer);
      expect(timer.getAttribute('aria-live')).toBe('off');

      tick(1000);
      fixture.detectChanges();

      expect(readableText(timer)).toBe(
        'Remaining monitoring time: 4 minutes 59 seconds'
      );
      discardPeriodicTasks();
    }));
  });

  describe('Leaving and opening the Testing page again during monitoring', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('duration', 300);
    });

    /**
     * Destroys the timer, as leaving the Testing page does, and shows a new
     * one when the page is opened again `awayMs` later. Call inside `fakeAsync`.
     */
    function openPageAgainAfter(
      awayMs: number
    ): ComponentFixture<TimerComponent> {
      fixture.destroy();
      tick(awayMs);
      const reopened = TestBed.createComponent(TimerComponent);
      reopened.componentRef.setInput('duration', 300);
      reopened.detectChanges();
      return reopened;
    }

    it('should show the actual remaining time instead of starting over', fakeAsync(() => {
      fixture.detectChanges();
      tick(60_000);

      const reopened = openPageAgainAfter(30_000);
      const timeValue = (reopened.nativeElement as HTMLElement).querySelector(
        '#monitoring-timer-value'
      );

      expect(reopened.componentInstance.remainingSeconds).toBe(210);
      expect(timeValue?.textContent?.trim()).toBe('03:30');

      tick(1000);
      reopened.detectChanges();

      expect(timeValue?.textContent?.trim()).toBe('03:29');
      reopened.destroy();
    }));

    it('should keep the saved countdown when the page is left', fakeAsync(() => {
      fixture.detectChanges();
      tick(60_000);

      fixture.destroy();

      expect(localStorage.getItem(MONITORING_TIMER_STORAGE_KEY)).not.toBeNull();
    }));

    it('should not announce that monitoring completed when the page is left', fakeAsync(() => {
      fixture.detectChanges();
      tick(60_000);
      liveAnnouncerSpy.announce.calls.reset();

      fixture.destroy();

      expect(liveAnnouncerSpy.announce).not.toHaveBeenCalled();
    }));

    it('should announce that monitoring is in progress, not that it started, when the page is opened again', fakeAsync(() => {
      fixture.detectChanges();
      tick(60_000);
      liveAnnouncerSpy.announce.calls.reset();

      const reopened = openPageAgainAfter(30_000);

      expect(liveAnnouncerSpy.announce).toHaveBeenCalledOnceWith(
        'Monitoring in progress. 4 minutes remaining.',
        'polite'
      );
      reopened.destroy();
    }));

    it('should announce that monitoring started when shown as the Monitoring phase starts', fakeAsync(() => {
      // The app saves the countdown as soon as the Monitoring phase starts.
      TestBed.inject(MonitoringTimerService).startSession(300);

      fixture.detectChanges();

      expect(component.remainingSeconds).toBe(300);
      expect(liveAnnouncerSpy.announce).toHaveBeenCalledOnceWith(
        'Monitoring started. 5 minutes remaining.',
        'polite'
      );
      discardPeriodicTasks();
    }));
  });
});

describe('TimerComponent milestone announcements', () => {
  let fixture: ComponentFixture<TimerComponent>;

  beforeEach(() => {
    clearStoredTimerSession();
    // Real CDK LiveAnnouncer: its persistent live region is appended to <body>.
    TestBed.configureTestingModule({ imports: [TimerComponent] });
    fixture = TestBed.createComponent(TimerComponent);
    fixture.componentRef.setInput('duration', 120);
  });

  afterEach(() => {
    clearStoredTimerSession();
  });

  /** Expects one element in the page to hold `message`: a polite live region outside the timer. */
  function expectAnnouncedOnce(message: string): void {
    const holders = elementsWithText(document.body, message);

    expect(holders.length).withContext(`elements holding "${message}"`).toBe(1);
    expect(holders[0]?.closest('[aria-live]')?.getAttribute('aria-live'))
      .withContext(`politeness of "${message}"`)
      .toBe('polite');
    expect(holders[0]?.closest('[role="timer"]'))
      .withContext(`timer holding "${message}"`)
      .toBeNull();
  }

  it('should announce each milestone once from a polite live region outside the timer', fakeAsync(() => {
    fixture.detectChanges();
    tick(100); // LiveAnnouncer sets its message after 100 ms.
    expectAnnouncedOnce('Monitoring started. 2 minutes remaining.');

    const milestones: Array<[number, string]> = [
      [60_000, '1 minute remaining'],
      [30_000, '30 seconds remaining'],
      [20_000, '10 seconds remaining'],
      [10_000, 'Monitoring period completed'],
    ];
    for (const [elapsedMs, message] of milestones) {
      tick(elapsedMs);
      fixture.detectChanges();
      expectAnnouncedOnce(message);
    }
    discardPeriodicTasks();
  }));
});
