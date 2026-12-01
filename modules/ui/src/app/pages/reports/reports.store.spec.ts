/*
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

import { TestRunService } from '../../services/test-run.service';
import SpyObj = jasmine.SpyObj;
import { TestBed } from '@angular/core/testing';
import { skip, take } from 'rxjs';
import { of } from 'rxjs/internal/observable/of';
import { ReportsComponentState, ReportsStore } from './reports.store';
import { DateRange } from '../../model/filters';
import { HistoryTestrun } from '../../model/testrun-status';
import {
  EMPTY_FILTERS,
  FILTERS,
  FORMATTED_HISTORY,
  HISTORY,
  HISTORY_AFTER_REMOVE,
} from '../../mocks/reports.mock';
import { DatePipe } from '@angular/common';
import { MatRow } from '@angular/material/table';
import { MatSort } from '@angular/material/sort';
import { MatPaginator } from '@angular/material/paginator';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { selectReports, selectRiskProfiles } from '../../store/selectors';
import { AppState } from '../../store/state';
import { setReports } from '../../store/actions';
import { TestingType } from '../../model/device';

describe('ReportsStore', () => {
  let reportsStore: ReportsStore;
  let mockService: SpyObj<TestRunService>;
  let store: MockStore<AppState>;

  beforeEach(() => {
    mockService = jasmine.createSpyObj(['deleteReport']);

    TestBed.configureTestingModule({
      providers: [
        ReportsStore,
        { provide: TestRunService, useValue: mockService },
        provideMockStore({
          selectors: [
            { selector: selectRiskProfiles, value: [] },
            { selector: selectReports, value: [] },
          ],
        }),
        DatePipe,
      ],
    });

    reportsStore = TestBed.inject(ReportsStore);
    store = TestBed.inject(MockStore);

    spyOn(store, 'dispatch').and.callThrough();
  });

  it('should be created', () => {
    expect(reportsStore).toBeTruthy();
  });

  describe('updaters', () => {
    it('should update activeFiler', (done: DoneFn) => {
      reportsStore.viewModel$.pipe(skip(1), take(1)).subscribe(store => {
        expect(store.activeFilter).toEqual('filter');
        done();
      });

      reportsStore.setActiveFiler('filter');
    });

    it('should update filterOpened', (done: DoneFn) => {
      reportsStore.viewModel$.pipe(skip(1), take(1)).subscribe(store => {
        expect(store.filterOpened).toEqual(true);
        done();
      });

      reportsStore.setFilterOpened(true);
    });

    it('should update isFiltersEmpty', (done: DoneFn) => {
      reportsStore.viewModel$.pipe(skip(1), take(1)).subscribe(store => {
        expect(store.isFiltersEmpty).toEqual(false);
        done();
      });

      reportsStore.setIsFiltersEmpty(false);
    });

    it('should update selectedRow', (done: DoneFn) => {
      const row = new MatRow();
      reportsStore.viewModel$.pipe(skip(1), take(1)).subscribe(store => {
        expect(store.selectedRow).toEqual(row);
        done();
      });

      reportsStore.setSelectedRow(row);
    });

    it('should update filteredValues', (done: DoneFn) => {
      const filters = { ...FILTERS };

      reportsStore.viewModel$.pipe(skip(1), take(1)).subscribe(store => {
        expect(store.filteredValues).toEqual(filters);
        done();
      });

      reportsStore.updateFilteredValues(filters);
    });

    it('should update dataSource', (done: DoneFn) => {
      reportsStore.viewModel$.pipe(skip(1), take(1)).subscribe(store => {
        expect(store.dataSource.data).toEqual(FORMATTED_HISTORY);
        expect(store.dataLoaded).toEqual(true);
        done();
      });

      reportsStore.setDataSource([...HISTORY]);
    });
  });

  describe('selectors', () => {
    it('should select state', done => {
      reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
        expect(store).toEqual({
          displayedColumns: [
            'expand',
            'started',
            'duration',
            'deviceInfo',
            'deviceFirmware',
            'program',
            'status',
            'report',
          ],
          chips: ['chips'],
          dataSource: store.dataSource,
          filterOpened: false,
          activeFilter: '',
          filteredValues: {
            deviceInfo: '',
            deviceFirmware: '',
            assessmentType: '',
            results: [],
            dateRange: '',
            quickSearch: [],
            location: '',
            linuxEnv: '',
            pythonVersion: '',
            kernel: '',
          },
          dataLoaded: true,
          selectedRow: null,
          isFiltersEmpty: true,
          profiles: [],
        });
        done();
      });
    });
  });

  describe('effects', () => {
    describe('getReports', () => {
      it('should update store', done => {
        store.overrideSelector(selectReports, [...HISTORY]);
        store.refreshState();

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.dataSource.data).toEqual(FORMATTED_HISTORY);
          done();
        });

        reportsStore.getReports();
      });
    });

    describe('deleteReport', () => {
      it('should update store', done => {
        mockService.deleteReport.and.returnValue(of(true));
        store.overrideSelector(selectReports, [...HISTORY]);
        store.refreshState();

        reportsStore.deleteReport({ url: '/report/1234', onDelete: () => {} });

        expect(store.dispatch).toHaveBeenCalledWith(
          setReports({ reports: HISTORY_AFTER_REMOVE })
        );
        done();
      });

      it('should update store after remove with null mac_addr', done => {
        mockService.deleteReport.and.returnValue(of(true));
        store.overrideSelector(selectReports, [...HISTORY_AFTER_REMOVE]);
        store.refreshState();

        reportsStore.deleteReport({
          url: '/report/12345',
          onDelete: () => {},
        });

        expect(store.dispatch).toHaveBeenCalledWith(
          setReports({ reports: [HISTORY_AFTER_REMOVE[0]] })
        );
        done();
      });

      it('should call onDelete once the report is deleted, before it is removed', () => {
        mockService.deleteReport.and.returnValue(of(true));
        store.overrideSelector(selectReports, [...HISTORY]);
        store.refreshState();
        const onDelete = jasmine.createSpy('onDelete').and.callFake(() => {
          // The report's row is still rendered, so focus can move off it.
          expect(store.dispatch).not.toHaveBeenCalled();
        });

        reportsStore.deleteReport({ url: '/report/1234', onDelete });

        expect(onDelete).toHaveBeenCalledTimes(1);
        expect(store.dispatch).toHaveBeenCalledWith(
          setReports({ reports: HISTORY_AFTER_REMOVE })
        );
      });

      it('should not call onDelete when the report is not deleted', () => {
        mockService.deleteReport.and.returnValue(of(false));
        store.overrideSelector(selectReports, [...HISTORY]);
        store.refreshState();
        const onDelete = jasmine.createSpy('onDelete');

        reportsStore.deleteReport({ url: '/report/1234', onDelete });

        expect(onDelete).not.toHaveBeenCalled();
        expect(store.dispatch).not.toHaveBeenCalled();
      });
    });

    describe('updateSort', () => {
      it('should update store', done => {
        const sort = new MatSort();
        store.overrideSelector(selectReports, [...HISTORY]);

        reportsStore.updateSort(sort);

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.dataSource.sort).toEqual(sort);
          done();
        });
      });
    });

    describe('updatePaginator', () => {
      it('should update store with paginator', done => {
        const paginator = {
          pageIndex: 0,
          pageSize: 10,
          page: of(),
          initialized: of(),
        } as unknown as MatPaginator;
        store.overrideSelector(selectReports, [...HISTORY]);

        reportsStore.updatePaginator(paginator);

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.dataSource.paginator).toEqual(paginator);
          done();
        });
      });
    });

    describe('setFilteredValuesResults', () => {
      it('should update store', done => {
        const updatedFilters = { ...FILTERS, ...{ results: ['test2'] } };
        store.overrideSelector(selectReports, [...HISTORY]);
        reportsStore.setFilteredValues({ ...FILTERS });

        reportsStore.setFilteredValuesResults(['test2']);

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.filteredValues).toEqual(updatedFilters);
          expect(store.dataSource.filter).toEqual(
            JSON.stringify(updatedFilters)
          );
          done();
        });
      });
    });

    describe('setFilteredValuesDeviceInfo', () => {
      it('should update store', done => {
        const updatedFilters = { ...FILTERS, ...{ deviceInfo: 'test2' } };
        store.overrideSelector(selectReports, [...HISTORY]);
        reportsStore.setFilteredValues({ ...FILTERS });

        reportsStore.setFilteredValuesDeviceInfo('test2');

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.filteredValues).toEqual(updatedFilters);
          expect(store.dataSource.filter).toEqual(
            JSON.stringify(updatedFilters)
          );
          done();
        });
      });
    });

    describe('setFilteredValuesQuickSearch', () => {
      it('should update store', done => {
        const updatedFilters = { ...FILTERS, ...{ quickSearch: ['test2'] } };
        store.overrideSelector(selectReports, [...HISTORY]);
        reportsStore.setFilteredValues({ ...FILTERS });

        reportsStore.setFilteredValuesQuickSearch(['test2']);

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.filteredValues).toEqual(updatedFilters);
          expect(store.dataSource.filter).toEqual(
            JSON.stringify(updatedFilters)
          );
          done();
        });
      });

      it('should filter by location, kernel, or linux_env', done => {
        reportsStore.setDataSource([...HISTORY]);
        reportsStore.setFilteredValuesQuickSearch('Data Center Alpha');

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.dataSource.filteredData.length).toBe(3);
          done();
        });
      });

      it('should filter by kernel', done => {
        reportsStore.setDataSource([...HISTORY]);
        reportsStore.setFilteredValuesQuickSearch('Linux 6.8');

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.dataSource.filteredData.length).toBe(3);
          done();
        });
      });

      it('should filter by linux_env', done => {
        reportsStore.setDataSource([...HISTORY]);
        reportsStore.setFilteredValuesQuickSearch('Ubuntu 24.04');

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.dataSource.filteredData.length).toBe(3);
          done();
        });
      });

      it('should filter by python_version', done => {
        reportsStore.setDataSource([...HISTORY]);
        reportsStore.setFilteredValuesQuickSearch('3.11.2');

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.dataSource.filteredData.length).toBe(3);
          done();
        });
      });

      it('should filter by mac address', done => {
        reportsStore.setDataSource([...HISTORY]);
        reportsStore.setFilteredValuesQuickSearch('05:07');

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.dataSource.filteredData.length).toBe(1);
          done();
        });
      });

      it('should filter by formatted timestamp date', done => {
        reportsStore.setDataSource([...HISTORY]);
        reportsStore.setFilteredValuesQuickSearch('Jul 2023');

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.dataSource.filteredData.length).toBe(1);
          done();
        });
      });

      it('should apply AND operation across multiple quickSearch queries', done => {
        reportsStore.setDataSource([...HISTORY]);
        reportsStore.setFilteredValuesQuickSearch([
          'Data Center Alpha',
          '1.2.3',
        ]);

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.dataSource.filteredData.length).toBe(1);
          expect(store.dataSource.filteredData[0].deviceFirmware).toBe('1.2.3');
          done();
        });
      });

      it('should return 0 items when one of the AND queries does not match', done => {
        reportsStore.setDataSource([...HISTORY]);
        reportsStore.setFilteredValuesQuickSearch([
          'Data Center Alpha',
          'NonexistentDevice',
        ]);

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.dataSource.filteredData.length).toBe(0);
          done();
        });
      });
    });

    describe('setFilteredValuesDeviceFirmware', () => {
      it('should update store', done => {
        const updatedFilters = { ...FILTERS, ...{ deviceFirmware: 'test2' } };
        store.overrideSelector(selectReports, [...HISTORY]);
        reportsStore.setFilteredValues({ ...FILTERS });

        reportsStore.setFilteredValuesDeviceFirmware('test2');

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.filteredValues).toEqual(updatedFilters);
          expect(store.dataSource.filter).toEqual(
            JSON.stringify(updatedFilters)
          );
          done();
        });
      });
    });

    describe('setFilteredValuesAssessmentType', () => {
      it('should update store', done => {
        const updatedFilters = { ...FILTERS, ...{ assessmentType: 'test2' } };
        store.overrideSelector(selectReports, [...HISTORY]);
        reportsStore.setFilteredValues({ ...FILTERS });

        reportsStore.setFilteredValuesAssessmentType('test2');

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.filteredValues).toEqual(updatedFilters);
          expect(store.dataSource.filter).toEqual(
            JSON.stringify(updatedFilters)
          );
          done();
        });
      });
    });

    describe('setFilteredValuesDateRange', () => {
      it('should update store', done => {
        const updatedFilters = { ...FILTERS, ...{ dateRange: 'test2' } };
        store.overrideSelector(selectReports, [...HISTORY]);
        reportsStore.setFilteredValues({ ...FILTERS });

        reportsStore.setFilteredValuesDateRange('test2');

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.filteredValues).toEqual(updatedFilters);
          expect(store.dataSource.filter).toEqual(
            JSON.stringify(updatedFilters)
          );
          done();
        });
      });
    });

    describe('setFilteredValuesLocation', () => {
      it('should update store', done => {
        const updatedFilters = { ...FILTERS, ...{ location: 'test2' } };
        store.overrideSelector(selectReports, [...HISTORY]);
        reportsStore.setFilteredValues({ ...FILTERS });

        reportsStore.setFilteredValuesLocation('test2');

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.filteredValues).toEqual(updatedFilters);
          expect(store.dataSource.filter).toEqual(
            JSON.stringify(updatedFilters)
          );
          done();
        });
      });
    });

    describe('setFilteredValuesLinuxEnv', () => {
      it('should update store', done => {
        const updatedFilters = { ...FILTERS, ...{ linuxEnv: 'test2' } };
        store.overrideSelector(selectReports, [...HISTORY]);
        reportsStore.setFilteredValues({ ...FILTERS });

        reportsStore.setFilteredValuesLinuxEnv('test2');

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.filteredValues).toEqual(updatedFilters);
          expect(store.dataSource.filter).toEqual(
            JSON.stringify(updatedFilters)
          );
          done();
        });
      });
    });

    describe('setFilteredValuesPythonVersion', () => {
      it('should update store', done => {
        const updatedFilters = { ...FILTERS, ...{ pythonVersion: 'test2' } };
        store.overrideSelector(selectReports, [...HISTORY]);
        reportsStore.setFilteredValues({ ...FILTERS });

        reportsStore.setFilteredValuesPythonVersion('test2');

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.filteredValues).toEqual(updatedFilters);
          expect(store.dataSource.filter).toEqual(
            JSON.stringify(updatedFilters)
          );
          done();
        });
      });
    });

    describe('setFilteredValuesKernel', () => {
      it('should update store', done => {
        const updatedFilters = { ...FILTERS, ...{ kernel: 'test2' } };
        store.overrideSelector(selectReports, [...HISTORY]);
        reportsStore.setFilteredValues({ ...FILTERS });

        reportsStore.setFilteredValuesKernel('test2');

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.filteredValues).toEqual(updatedFilters);
          expect(store.dataSource.filter).toEqual(
            JSON.stringify(updatedFilters)
          );
          done();
        });
      });
    });

    describe('setFilteredValues', () => {
      it('should update store', done => {
        const updatedFilters = { ...EMPTY_FILTERS };
        store.overrideSelector(selectReports, [...HISTORY]);
        reportsStore.setFilteredValues({ ...FILTERS });

        reportsStore.setFilteredValues(updatedFilters);

        reportsStore.viewModel$.pipe(take(1)).subscribe(store => {
          expect(store.filteredValues).toEqual(updatedFilters);
          expect(store.dataSource.filter).toEqual(
            JSON.stringify(updatedFilters)
          );
          done();
        });
      });
    });

    describe('fetchReports', () => {
      it('should dispatch fetchReports action', () => {
        reportsStore.fetchReports();
        expect(store.dispatch).toHaveBeenCalled();
      });
    });

    describe('sortingDataAccessor and formatting helpers', () => {
      it('sortingDataAccessor should handle string and non-string values', () => {
        reportsStore.setDataSource([...HISTORY]);
        const dataSource = (
          reportsStore as unknown as { get: () => ReportsComponentState }
        ).get().dataSource;

        expect(
          dataSource.sortingDataAccessor(
            { deviceInfo: 'Raspberry Pi' } as HistoryTestrun,
            'deviceInfo'
          )
        ).toBe('raspberry pi');
        expect(
          dataSource.sortingDataAccessor(
            { count: 123 } as unknown as HistoryTestrun,
            'count'
          )
        ).toBe(123);
      });

      it('should handle Pilot test pack and non-complete qualification in test results', done => {
        const pilotItem = {
          ...HISTORY[0],
          device: {
            ...HISTORY[0].device,
            test_pack: TestingType.Pilot,
          },
          status: 'In Progress',
        };
        const incompleteQualItem = {
          ...HISTORY[0],
          device: {
            ...HISTORY[0].device,
            test_pack: TestingType.Qualification,
          },
          status: 'Running',
          result: null,
        };

        reportsStore.setDataSource([
          pilotItem as unknown as HistoryTestrun,
          incompleteQualItem as unknown as HistoryTestrun,
        ]);

        reportsStore.viewModel$.pipe(take(1)).subscribe(vm => {
          expect(vm.dataSource.data[0].testResult).toBe('In Progress');
          expect(vm.dataSource.data[1].testResult).toBe('Running');
          done();
        });
      });

      it('should handle missing started or finished dates in duration calculation', done => {
        const itemWithoutDates = {
          ...HISTORY[0],
          started: null,
          finished: null,
        };

        reportsStore.setDataSource([
          itemWithoutDates as unknown as HistoryTestrun,
        ]);

        reportsStore.viewModel$.pipe(take(1)).subscribe(vm => {
          expect(vm.dataSource.data[0].duration).toBe('');
          done();
        });
      });
    });

    describe('DateRange and search query filter variations', () => {
      it('should filter by date strings in dateRange', done => {
        reportsStore.setDataSource([...HISTORY]);

        reportsStore.setFilteredValuesDateRange({
          start: '2023-06-20T00:00:00Z',
          end: '2023-06-25T23:59:59Z',
        } as unknown as DateRange);

        reportsStore.viewModel$.pipe(take(1)).subscribe(vm => {
          expect(vm.dataSource.filteredData.length).toBe(2);
          done();
        });
      });

      it('should filter out items outside DateRange', done => {
        reportsStore.setDataSource([...HISTORY]);

        reportsStore.setFilteredValuesDateRange({
          start: '2024-01-01T00:00:00Z',
          end: '2024-01-05T23:59:59Z',
        } as unknown as DateRange);

        reportsStore.viewModel$.pipe(take(1)).subscribe(vm => {
          expect(vm.dataSource.filteredData.length).toBe(0);
          done();
        });
      });

      it('should return all items when quickSearch is empty or contains only whitespace', done => {
        reportsStore.setDataSource([...HISTORY]);
        reportsStore.setFilteredValuesQuickSearch('   ');

        reportsStore.viewModel$.pipe(take(1)).subscribe(vm => {
          expect(vm.dataSource.filteredData.length).toBe(3);
          done();
        });
      });

      it('should filter by assessmentType', done => {
        reportsStore.setDataSource([...HISTORY]);
        reportsStore.setFilteredValuesAssessmentType('Qualification');

        reportsStore.viewModel$.pipe(take(1)).subscribe(vm => {
          expect(vm.dataSource.filteredData.length).toBe(3);
          expect(vm.dataSource.filteredData[0].program).toContain(
            'Qualification'
          );
          done();
        });
      });

      it('should filter out items when assessmentType does not match', done => {
        reportsStore.setDataSource([...HISTORY]);
        reportsStore.setFilteredValuesAssessmentType('Pilot');

        reportsStore.viewModel$.pipe(take(1)).subscribe(vm => {
          expect(vm.dataSource.filteredData.length).toBe(0);
          done();
        });
      });
    });
  });
});
