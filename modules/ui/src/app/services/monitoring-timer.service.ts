/**
 * Copyright 2026 Google LLC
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
import { Injectable } from '@angular/core';

export const MONITORING_TIMER_STORAGE_KEY = 'testrun_monitoring_timer_session';

export interface TimerSessionData {
  startTime: number;
  endTime: number;
  duration: number;
}

/**
 * Saves the countdown of the device Monitoring phase in Web Storage. The
 * countdown outlives the timer on the Testing page, which is destroyed when
 * the user opens another page, so the timer shows the actual remaining time
 * when the page is opened again or the browser is refreshed.
 */
@Injectable({ providedIn: 'root' })
export class MonitoringTimerService {
  /** Returns the saved countdown if it has not ended by `now`, or `null`. */
  getActiveSession(now = Date.now()): TimerSessionData | null {
    const session = this.getSession();
    return session && session.endTime > now ? session : null;
  }

  /** Returns the saved countdown, or `null` if none is saved or readable. */
  getSession(): TimerSessionData | null {
    try {
      const raw =
        localStorage.getItem(MONITORING_TIMER_STORAGE_KEY) ||
        sessionStorage.getItem(MONITORING_TIMER_STORAGE_KEY);
      if (raw && raw.trim() !== '') {
        return JSON.parse(raw) as TimerSessionData;
      }
    } catch {
      // Ignore storage parse errors
    }
    return null;
  }

  /** Saves and returns a countdown of `duration` seconds starting `now`. */
  startSession(duration: number, now = Date.now()): TimerSessionData {
    const session: TimerSessionData = {
      startTime: now,
      endTime: now + duration * 1000,
      duration,
    };
    try {
      const serialized = JSON.stringify(session);
      localStorage.setItem(MONITORING_TIMER_STORAGE_KEY, serialized);
      sessionStorage.setItem(MONITORING_TIMER_STORAGE_KEY, serialized);
    } catch {
      // Ignore storage errors
    }
    return session;
  }

  /** Forgets the saved countdown. */
  clearSession(): void {
    try {
      localStorage.removeItem(MONITORING_TIMER_STORAGE_KEY);
      sessionStorage.removeItem(MONITORING_TIMER_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}
