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
import { TestBed } from '@angular/core/testing';

import {
  MONITORING_TIMER_STORAGE_KEY,
  MonitoringTimerService,
  TimerSessionData,
} from './monitoring-timer.service';

describe('MonitoringTimerService', () => {
  let service: MonitoringTimerService;

  beforeEach(() => {
    localStorage.removeItem(MONITORING_TIMER_STORAGE_KEY);
    sessionStorage.removeItem(MONITORING_TIMER_STORAGE_KEY);
    TestBed.configureTestingModule({});
    service = TestBed.inject(MonitoringTimerService);
  });

  afterEach(() => {
    service.clearSession();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('#startSession', () => {
    it('should save and return a countdown of the given duration that starts now', () => {
      const expected: TimerSessionData = {
        startTime: 1_000,
        endTime: 301_000,
        duration: 300,
      };

      expect(service.startSession(300, 1_000)).toEqual(expected);
      expect(localStorage.getItem(MONITORING_TIMER_STORAGE_KEY)).toBe(
        JSON.stringify(expected)
      );
      expect(sessionStorage.getItem(MONITORING_TIMER_STORAGE_KEY)).toBe(
        JSON.stringify(expected)
      );
    });
  });

  describe('#getSession', () => {
    it('should return null when no countdown is saved', () => {
      expect(service.getSession()).toBeNull();
    });

    it('should return the saved countdown', () => {
      const session = service.startSession(60);

      expect(service.getSession()).toEqual(session);
    });

    it('should return session from sessionStorage if localStorage returns null', () => {
      const now = Date.now();
      const mockSession: TimerSessionData = {
        startTime: now,
        endTime: now + 60000,
        duration: 60,
      };

      spyOn(localStorage, 'getItem').and.returnValue(null);
      spyOn(sessionStorage, 'getItem').and.returnValue(
        JSON.stringify(mockSession)
      );

      expect(service.getSession()).toEqual(mockSession);
    });

    it('should return null if storage contains invalid JSON or whitespace', () => {
      spyOn(localStorage, 'getItem').and.returnValue('   ');
      expect(service.getSession()).toBeNull();

      (localStorage.getItem as jasmine.Spy).and.returnValue('invalid-json{{{');
      expect(service.getSession()).toBeNull();
    });
  });

  describe('#getActiveSession', () => {
    it('should return null when no countdown is saved', () => {
      expect(service.getActiveSession()).toBeNull();
    });

    it('should return the saved countdown only until it ends', () => {
      const session = service.startSession(60, 1_000);

      expect(service.getActiveSession(1_000)).toEqual(session);
      expect(service.getActiveSession(60_999)).toEqual(session);
      expect(service.getActiveSession(61_000)).toBeNull();
    });
  });

  describe('#clearSession', () => {
    it('should forget the saved countdown', () => {
      service.startSession(60);

      service.clearSession();

      expect(service.getSession()).toBeNull();
      expect(localStorage.getItem(MONITORING_TIMER_STORAGE_KEY)).toBeNull();
      expect(sessionStorage.getItem(MONITORING_TIMER_STORAGE_KEY)).toBeNull();
    });
  });

  it('should handle storage errors gracefully in startSession, clearSession, and getSession', () => {
    spyOn(localStorage, 'setItem').and.throwError('QuotaExceeded');
    expect(service.startSession(100, 0)).toEqual({
      startTime: 0,
      endTime: 100_000,
      duration: 100,
    });

    spyOn(localStorage, 'removeItem').and.throwError('StorageError');
    expect(() => service.clearSession()).not.toThrow();

    spyOn(localStorage, 'getItem').and.throwError('AccessError');
    expect(service.getSession()).toBeNull();
    expect(service.getActiveSession()).toBeNull();
  });
});
