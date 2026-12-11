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
  fakeAsync,
  TestBed,
  tick,
} from '@angular/core/testing';

import { ReportsComponent } from './reports.component';
import { TestRunService } from '../../services/test-run.service';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { LiveAnnouncer } from '@angular/cdk/a11y';
import { MatDialogRef } from '@angular/material/dialog';
import { FilterDialogComponent } from './components/filter-dialog/filter-dialog.component';
import { ElementRef, NgZone } from '@angular/core';
import { MatNativeDateModule } from '@angular/material/core';
import {
  DateRange,
  FilterItem,
  FilterName,
  FilterTitle,
  Filters,
} from '../../model/filters';
import SpyObj = jasmine.SpyObj;
import { DATA_SOURCE_INITIAL_VALUE, ReportsStore } from './reports.store';
import {
  DATA_SOURCE_FOR_EMPTY_FILTERS,
  DATA_SOURCE_INITIAL_VALUE_NOT_EMPTY,
  FORMATTED_HISTORY,
  HISTORY,
} from '../../mocks/reports.mock';
import { MatTableDataSource } from '@angular/material/table';
import { MatSort } from '@angular/material/sort';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { Breakpoints } from '@angular/cdk/layout';
import { HistoryTestrun } from '../../model/testrun-status';
import { SCREEN_SIZE_PAGE_SIZES } from './reports.component';

describe('ReportsComponent', () => {
  let component: ReportsComponent;
  let fixture: ComponentFixture<ReportsComponent>;
  let compiled: HTMLElement;
  let mockService: SpyObj<TestRunService>;
  let mockLiveAnnouncer: SpyObj<LiveAnnouncer>;
  let mockReportsStore: SpyObj<ReportsStore>;

  const getViewModel = (
    dataSource: MatTableDataSource<HistoryTestrun>,
    dataLoaded: boolean
  ) => {
    return of({
      displayedColumns: [
        'expand',
        'started',
        'duration',
        'deviceInfo',
        'deviceFirmware',
        'status',
        'report',
      ],
      chips: ['chips'],
      dataSource: dataSource,
      filterOpened: false,
      activeFilter: '',
      filteredValues: {
        deviceInfo: '',
        deviceFirmware: '',
        assessmentType: '',
        results: ['compliant'],
        dateRange: '',
        quickSearch: [],
        location: '',
        linuxEnv: '',
        pythonVersion: '',
        kernel: '',
      },
      dataLoaded: dataLoaded,
      selectedRow: null,
      isFiltersEmpty: true,
      profiles: [],
    });
  };
  beforeEach(() => {
    mockService = jasmine.createSpyObj([
      'getResultClass',
      'getReportLink',
      'downloadZip',
    ]);
    mockReportsStore = jasmine.createSpyObj('ReportsStore', [
      'deleteReport',
      'setSelectedRow',
      'setFilteredValues',
      'setFilteredValuesDateRange',
      'setFilteredValuesDeviceFirmware',
      'setFilteredValuesDeviceInfo',
      'setFilteredValuesAssessmentType',
      'setFilteredValuesQuickSearch',
      'setFilteredValuesResults',
      'setFilteredValuesLocation',
      'setFilteredValuesLinuxEnv',
      'setFilteredValuesPythonVersion',
      'setFilteredValuesKernel',
      'setActiveFiler',
      'setFilterOpened',
      'updateSort',
      'updatePaginator',
      'getReports',
      'fetchReports',
    ]);
    mockLiveAnnouncer = jasmine.createSpyObj(['announce']);

    TestBed.configureTestingModule({
      // The app provides the date adapter at the root, as `main.ts` does; the
      // "Select dates" filter dialog needs it for its calendar.
      imports: [BrowserAnimationsModule, MatNativeDateModule, ReportsComponent],
      providers: [
        { provide: TestRunService, useValue: mockService },
        { provide: ReportsStore, useValue: mockReportsStore },
        { provide: LiveAnnouncer, useValue: mockLiveAnnouncer },
      ],
    });
    TestBed.overrideProvider(ReportsStore, { useValue: mockReportsStore });
    fixture = TestBed.createComponent(ReportsComponent);
    component = fixture.componentInstance;
    component.viewModel$ = getViewModel(DATA_SOURCE_INITIAL_VALUE, false);
    compiled = fixture.nativeElement as HTMLElement;
  });

  describe('Class tests', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    describe('ngOnInit', () => {
      it('should get reports', fakeAsync(() => {
        component.ngOnInit();

        expect(mockReportsStore.fetchReports).toHaveBeenCalled();
      }));

      it('should update sort if sort viewChild is available', () => {
        const mockSort = new MatSort();
        spyOn(component, 'sort').and.returnValue(mockSort);

        component.ngOnInit();

        expect(mockReportsStore.updateSort).toHaveBeenCalledWith(mockSort);
      });

      it('should update paginator if paginator viewChild is available', () => {
        const mockPaginator = {
          pageIndex: 0,
          pageSize: 10,
        } as unknown as MatPaginator;
        spyOn(component, 'paginator').and.returnValue(mockPaginator);

        component.ngOnInit();

        expect(mockReportsStore.updatePaginator).toHaveBeenCalledWith(
          mockPaginator
        );
      });
    });

    it('#sortData should call liveAnnouncer with sorted direction message and update sort', () => {
      const mockSort = new MatSort();
      spyOn(component, 'sort').and.returnValue(mockSort);

      component.sortData({ active: '', direction: 'desc' });

      expect(mockReportsStore.updateSort).toHaveBeenCalledWith(mockSort);
      expect(mockLiveAnnouncer.announce).toHaveBeenCalledWith(
        'Sorted descending'
      );
    });

    it('#sortData should call liveAnnouncer with "Sorting cleared" message', () => {
      component.sortData({ active: '', direction: '' });

      expect(mockLiveAnnouncer.announce).toHaveBeenCalledWith(
        'Sorting cleared'
      );
    });

    it('#getFormattedDateString should return string in the format "d MMM y H:mm"', () => {
      const expectedResult = '23 Jun 2023 10:11';

      const result = component.getFormattedDateString(HISTORY[0].started);

      expect(result).toEqual(expectedResult);
    });

    it('#getFormattedDateString should return empty string if no date', () => {
      const expectedResult = '';

      const result = component.getFormattedDateString(null);

      expect(result).toEqual(expectedResult);
    });

    it('should open filter dialog with data', () => {
      const event = {
        currentTarget: null,
        stopPropagation: () => undefined,
        preventDefault: () => undefined,
      } as Event;
      const openSpy = spyOn(component.dialog, 'open').and.returnValue({
        afterClosed: () => of(true),
      } as MatDialogRef<typeof FilterDialogComponent>);
      fixture.detectChanges();

      component.openFilter({
        event,
        filter: '',
        title: '',
        filterOpened: false,
      });

      expect(openSpy).toHaveBeenCalled();
      expect(openSpy).toHaveBeenCalledWith(FilterDialogComponent, {
        ariaModal: true,
        data: {
          filter: '',
          title: '',
          trigger: new ElementRef(event.currentTarget),
          menuRect: undefined,
          itemRect: undefined,
        },
        autoFocus: true,
        hasBackdrop: true,
        disableClose: true,
        maxHeight: '100vh',
        panelClass: 'filter-form-dialog',
      });

      openSpy.calls.reset();
    });

    it('should update filteredValues when filter dialog closes with data', () => {
      const event = {
        currentTarget: null,
        stopPropagation: () => undefined,
        preventDefault: () => undefined,
      } as Event;

      const mockFilterResults = ['compliant'];
      const mockFilterDeviceInfo = 'mockDevice';
      const mockFilterDeviceFirmware = 'mockFirmware';
      const mockFilterAssessmentType = 'mockAssessmentType';
      const mockFilterDateRange = {
        start: 'Wed Jun 21 2023 00:00:00',
        end: 'Thu Jun 22 2023 00:00:00',
      };
      const mockFilterLocation = 'mockLocation';
      const mockFilterLinuxEnv = 'mockLinuxEnv';
      const mockFilterPythonVersion = 'mockPythonVersion';
      const mockFilterKernel = 'mockKernel';

      const mockFilteredData = {
        results: mockFilterResults,
        deviceInfo: mockFilterDeviceInfo,
        deviceFirmware: mockFilterDeviceFirmware,
        assessmentType: mockFilterAssessmentType,
        dateRange: mockFilterDateRange,
        location: mockFilterLocation,
        linuxEnv: mockFilterLinuxEnv,
        pythonVersion: mockFilterPythonVersion,
        kernel: mockFilterKernel,
      };

      spyOn(component.dialog, 'open').and.returnValue({
        afterClosed: () => of(mockFilteredData),
      } as MatDialogRef<typeof FilterDialogComponent>);
      fixture.detectChanges();

      component.openFilter({
        event,
        filter: FilterName.Started,
        title: FilterTitle.Started,
        filterOpened: false,
      });
      component.openFilter({
        event,
        filter: FilterName.Results,
        title: FilterTitle.Results,
        filterOpened: false,
      });
      component.openFilter({
        event,
        filter: FilterName.DeviceFirmware,
        title: FilterTitle.DeviceFirmware,
        filterOpened: false,
      });
      component.openFilter({
        event,
        filter: FilterName.DeviceInfo,
        title: FilterTitle.DeviceInfo,
        filterOpened: false,
      });
      component.openFilter({
        event,
        filter: FilterName.AssessmentType,
        title: FilterTitle.AssessmentType,
        filterOpened: false,
      });
      component.openFilter({
        event,
        filter: FilterName.Location,
        title: FilterTitle.Location,
        filterOpened: false,
      });
      component.openFilter({
        event,
        filter: FilterName.LinuxEnv,
        title: FilterTitle.LinuxEnv,
        filterOpened: false,
      });
      component.openFilter({
        event,
        filter: FilterName.PythonVersion,
        title: FilterTitle.PythonVersion,
        filterOpened: false,
      });
      component.openFilter({
        event,
        filter: FilterName.Kernel,
        title: FilterTitle.Kernel,
        filterOpened: false,
      });
      expect(mockReportsStore.setFilteredValuesResults).toHaveBeenCalledWith(
        mockFilterResults
      );
      expect(mockReportsStore.setFilteredValuesDeviceInfo).toHaveBeenCalledWith(
        mockFilterDeviceInfo
      );
      expect(
        mockReportsStore.setFilteredValuesDeviceFirmware
      ).toHaveBeenCalledWith(mockFilterDeviceFirmware);
      expect(
        mockReportsStore.setFilteredValuesAssessmentType
      ).toHaveBeenCalledWith(mockFilterAssessmentType);
      expect(mockReportsStore.setFilteredValuesDateRange).toHaveBeenCalledWith(
        mockFilterDateRange
      );
      expect(mockReportsStore.setFilteredValuesLocation).toHaveBeenCalledWith(
        mockFilterLocation
      );
      expect(mockReportsStore.setFilteredValuesLinuxEnv).toHaveBeenCalledWith(
        mockFilterLinuxEnv
      );
      expect(
        mockReportsStore.setFilteredValuesPythonVersion
      ).toHaveBeenCalledWith(mockFilterPythonVersion);
      expect(mockReportsStore.setFilteredValuesKernel).toHaveBeenCalledWith(
        mockFilterKernel
      );
    });

    describe('#focusNextButton (WCAG 2.4.3)', () => {
      let sidebarButton: HTMLButtonElement;

      beforeEach(() => {
        component.viewModel$ = getViewModel(
          DATA_SOURCE_INITIAL_VALUE_NOT_EMPTY,
          true
        );
        fixture.detectChanges();
        // The Reports button of the app sidebar, where focus used to jump.
        sidebarButton = document.createElement('button');
        sidebarButton.classList.add('app-sidebar-button-reports');
        document.body.appendChild(sidebarButton);
      });

      afterEach(() => {
        sidebarButton.remove();
      });

      /** Report rows, without their metadata detail rows. */
      function reportRows(): HTMLElement[] {
        return Array.from(
          compiled.querySelectorAll<HTMLElement>('tbody tr:not(.detail-row)')
        );
      }

      /** Marks the row of the report being deleted, as clicking it does. */
      function selectRow(row: HTMLElement): void {
        row.classList.add('report-selected');
      }

      /**
       * Expects `element` to get focus at once, while the deleted row is still
       * rendered, and to keep it. `tick` also runs rxjs' `setInterval`-based
       * timers, which `flush` skips.
       */
      function expectFocusToMoveTo(element: Element | null): void {
        expect(document.activeElement).withContext('at once').toBe(element);
        tick(1000);
        expect(document.activeElement).withContext('afterwards').toBe(element);
      }

      it('should focus next active element if exist', fakeAsync(() => {
        const row = window.document.querySelector('tbody tr') as HTMLElement;
        row.classList.add('report-selected');
        const nextButton = (window.document.querySelector(
          '.report-selected + tr + tr a'
        ) ||
          window.document.querySelector(
            '.report-selected + tr a'
          )) as HTMLButtonElement;
        const buttonFocusSpy = spyOn(nextButton, 'focus');

        component.focusNextButton();

        tick(50);

        expect(buttonFocusSpy).toHaveBeenCalled();
      }));

      it('should focus the link of the next report', fakeAsync(() => {
        const [first, second] = reportRows();
        selectRow(first);

        component.focusNextButton();

        expectFocusToMoveTo(second.querySelector('a'));
      }));

      it('should focus the link of the previous report, not the sidebar, when the last report is deleted', fakeAsync(() => {
        const rows = reportRows();
        selectRow(rows[rows.length - 1]);

        component.focusNextButton();

        expectFocusToMoveTo(rows[rows.length - 2].querySelector('a'));
        expect(document.activeElement).not.toBe(sidebarButton);
      }));

      it('should focus the "Reports" heading, not the sidebar, when the only report is deleted', fakeAsync(() => {
        component.viewModel$ = getViewModel(
          new MatTableDataSource<HistoryTestrun>([FORMATTED_HISTORY[0]]),
          true
        );
        fixture.detectChanges();
        const [row] = reportRows();
        selectRow(row);

        component.focusNextButton();

        const heading = compiled.querySelector('h2#reports-heading');
        expect(heading?.textContent?.trim()).toBe('Reports');
        expectFocusToMoveTo(heading);
        expect(document.activeElement).not.toBe(sidebarButton);
      }));
    });

    describe('#removeReport', () => {
      /** Makes the store report the deletion as confirmed by the server. */
      function confirmDeletions(): void {
        (mockReportsStore.deleteReport as jasmine.Spy).and.callFake(
          (params?: { onDelete?: () => void }) => params?.onDelete?.()
        );
      }

      it('#removeDevice should call delete report', () => {
        const data = HISTORY[0];
        component.removeReport(data);
        expect(mockReportsStore.deleteReport).toHaveBeenCalledWith(
          jasmine.objectContaining({ url: '/report/123' })
        );
      });

      it('should move focus off the deleted report and politely announce "Report deleted" once the server deletes it (WCAG 4.1.3)', () => {
        confirmDeletions();
        const focusSpy = spyOn(component, 'focusNextButton');

        component.removeReport(HISTORY[0]);

        expect(focusSpy).toHaveBeenCalledTimes(1);
        expect(mockLiveAnnouncer.announce).toHaveBeenCalledOnceWith(
          'Report deleted',
          'polite'
        );
      });

      it('should neither move focus nor announce while the deletion is pending or after it fails', () => {
        const focusSpy = spyOn(component, 'focusNextButton');

        component.removeReport(HISTORY[0]);

        expect(focusSpy).not.toHaveBeenCalled();
        expect(mockLiveAnnouncer.announce).not.toHaveBeenCalled();
      });
    });

    describe('filter announcements (WCAG 4.1.3)', () => {
      let dataSource: MatTableDataSource<HistoryTestrun>;

      beforeEach(() => {
        // Three reports of its own, so that filtering them does not leak.
        dataSource = new MatTableDataSource<HistoryTestrun>([
          ...FORMATTED_HISTORY,
        ]);
        component.viewModel$ = getViewModel(dataSource, true);
        fixture.detectChanges();
      });

      /** Shows only the reports with `firmware`, or all of them with `null`. */
      function showReportsWithFirmware(firmware: string | null): void {
        dataSource.filterPredicate = (report, filter) =>
          report.deviceFirmware === filter;
        dataSource.filter = firmware ?? '';
      }

      /**
       * Makes a filter `effect` of the store show only the reports with
       * `firmware`, or all of them with `null`, at once, as the store does.
       */
      function filterOn(effect: unknown, firmware: string | null): void {
        (effect as jasmine.Spy).and.callFake(() =>
          showReportsWithFirmware(firmware)
        );
      }

      /** The remove button of the filter chip with the given visible label. */
      function removeButtonOf(label: string): HTMLButtonElement {
        return compiled.querySelector(
          `app-search .filter-chip-remove[aria-label='Clear filter: ${label}']`
        ) as HTMLButtonElement;
      }

      /** Opens a filter dialog that closes with `result`, as "Ok" or "Cancel" do. */
      function closeFilterDialogWith(
        filter: FilterName,
        result?: Partial<Filters>
      ): void {
        spyOn(component.dialog, 'open').and.returnValue({
          afterClosed: () => of(result),
        } as MatDialogRef<typeof FilterDialogComponent>);
        component.openFilter({
          event: {
            currentTarget: null,
            stopPropagation: () => undefined,
            preventDefault: () => undefined,
          } as Event,
          filter,
          title: '',
          filterOpened: false,
        });
      }

      it('should politely announce a filter applied with "Ok" by its chip label and the number of reports', () => {
        closeFilterDialogWith(FilterName.Kernel, {
          ...new Filters(),
          kernel: '6.8',
        });

        expect(mockLiveAnnouncer.announce).toHaveBeenCalledOnceWith(
          'Filter applied: Kernel: 6.8. Showing 3 reports',
          'polite'
        );
      });

      it('should announce every selected result', () => {
        closeFilterDialogWith(FilterName.Results, {
          ...new Filters(),
          results: ['Compliant', 'Non-Compliant'],
        });

        expect(mockLiveAnnouncer.announce).toHaveBeenCalledOnceWith(
          'Filter applied: Result: Compliant, Non-Compliant. Showing 3 reports',
          'polite'
        );
      });

      it('should announce the selected dates', () => {
        closeFilterDialogWith(FilterName.Started, {
          ...new Filters(),
          dateRange: Object.assign(new DateRange(), {
            start: new Date(2023, 5, 21),
            end: new Date(2023, 5, 22),
          }),
        });

        expect(mockLiveAnnouncer.announce).toHaveBeenCalledOnceWith(
          'Filter applied: Started: 6/21/2023 - 6/22/2023. Showing 3 reports',
          'polite'
        );
      });

      it('should announce how many reports match once the filter applies', () => {
        filterOn(mockReportsStore.setFilteredValuesKernel, '1.2.2');

        closeFilterDialogWith(FilterName.Kernel, {
          ...new Filters(),
          kernel: '6.8',
        });

        expect(mockLiveAnnouncer.announce).toHaveBeenCalledOnceWith(
          'Filter applied: Kernel: 6.8. Showing 2 reports',
          'polite'
        );
      });

      it('should announce a single matching report as "1 report"', () => {
        filterOn(mockReportsStore.setFilteredValuesKernel, '1.2.3');

        closeFilterDialogWith(FilterName.Kernel, {
          ...new Filters(),
          kernel: '6.8',
        });

        expect(mockLiveAnnouncer.announce).toHaveBeenCalledOnceWith(
          'Filter applied: Kernel: 6.8. Showing 1 report',
          'polite'
        );
      });

      it('should announce that no report matches, as the empty table shows', () => {
        filterOn(mockReportsStore.setFilteredValuesKernel, '9.9.9');

        closeFilterDialogWith(FilterName.Kernel, {
          ...new Filters(),
          kernel: '9.9',
        });

        expect(mockLiveAnnouncer.announce).toHaveBeenCalledOnceWith(
          'Filter applied: Kernel: 9.9. No reports match the search criteria',
          'polite'
        );
      });

      it('should announce a removed filter chip with the number of reports that match without it', () => {
        showReportsWithFirmware('1.2.3');
        fixture.detectChanges();
        filterOn(mockReportsStore.setFilteredValues, null);

        removeButtonOf('Result: compliant').click();

        expect(mockLiveAnnouncer.announce).toHaveBeenCalledOnceWith(
          'Filter removed: Result: compliant. Showing 3 reports',
          'polite'
        );
      });

      it('should announce "All filters cleared" with the number of reports', () => {
        showReportsWithFirmware('1.2.3');
        fixture.detectChanges();
        filterOn(mockReportsStore.setFilteredValues, null);

        (
          compiled.querySelector(
            'app-search .clear-button'
          ) as HTMLButtonElement
        ).click();

        expect(mockLiveAnnouncer.announce).toHaveBeenCalledOnceWith(
          'All filters cleared. Showing 3 reports',
          'polite'
        );
      });

      it('should announce a search added with Enter with the number of reports that match it', () => {
        filterOn(mockReportsStore.setFilteredValues, '1.2.2');
        const input = compiled.querySelector(
          'app-search .search-input'
        ) as HTMLInputElement;
        input.value = '1.2.2';
        input.dispatchEvent(new Event('input'));

        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

        expect(mockLiveAnnouncer.announce).toHaveBeenCalledOnceWith(
          'Filter added: search: "1.2.2". Showing 2 reports',
          'polite'
        );
      });

      it('should not announce a filter when the dialog is cancelled', () => {
        closeFilterDialogWith(FilterName.Kernel, undefined);

        expect(mockLiveAnnouncer.announce).not.toHaveBeenCalled();
      });

      it('should not announce an empty filter as applied', () => {
        closeFilterDialogWith(FilterName.Kernel, new Filters());

        expect(mockLiveAnnouncer.announce).not.toHaveBeenCalled();
      });
    });

    describe('search query methods', () => {
      it('applySearchQuery should call setFilteredValuesQuickSearch', () => {
        component.searchQuery = 'testSearch';
        component.applySearchQuery();

        expect(
          mockReportsStore.setFilteredValuesQuickSearch
        ).toHaveBeenCalledWith('testSearch');
      });

      it('onSearchQueryChanged should update searchQuery and call applySearchQuery', () => {
        component.onSearchQueryChanged('newQuery');

        expect(component.searchQuery).toBe('newQuery');
        expect(
          mockReportsStore.setFilteredValuesQuickSearch
        ).toHaveBeenCalledWith('newQuery');
      });

      it('addSearchTag should set searchQuery and call applySearchQuery', () => {
        component.addSearchTag('tagSearch');

        expect(component.searchQuery).toBe('tagSearch');
        expect(
          mockReportsStore.setFilteredValuesQuickSearch
        ).toHaveBeenCalledWith('tagSearch');
      });

      it('clearSearchQuery should reset searchQuery and call applySearchQuery', () => {
        component.searchQuery = 'someQuery';
        component.clearSearchQuery();

        expect(component.searchQuery).toBe('');
        expect(
          mockReportsStore.setFilteredValuesQuickSearch
        ).toHaveBeenCalledWith('');
      });
    });

    describe('Row expansion methods', () => {
      it('toggleRowExpand should add and delete row from expandedRows and announce to screen reader', () => {
        const item = FORMATTED_HISTORY[0];
        expect(component.isExpanded(item)).toBeFalse();

        component.toggleRowExpand(item);
        expect(component.isExpanded(item)).toBeTrue();
        expect(mockLiveAnnouncer.announce).toHaveBeenCalledWith(
          `Metadata expanded for ${item.deviceInfo}`
        );

        component.toggleRowExpand(item);
        expect(component.isExpanded(item)).toBeFalse();
        expect(mockLiveAnnouncer.announce).toHaveBeenCalledWith(
          `Metadata collapsed for ${item.deviceInfo}`
        );
      });

      it('toggleRowExpand should stop event propagation when event is provided', () => {
        const item = FORMATTED_HISTORY[0];
        const event = jasmine.createSpyObj<Event>('Event', [
          'preventDefault',
          'stopPropagation',
        ]);

        component.toggleRowExpand(item, event);

        expect(event.preventDefault).toHaveBeenCalled();
        expect(event.stopPropagation).toHaveBeenCalled();
        expect(component.isExpanded(item)).toBeTrue();
      });

      it('getRowId should return sanitized identifier', () => {
        const item = {
          ...FORMATTED_HISTORY[0],
          started: '2023-06-23T10:11:00',
          deviceInfo: 'Raspberry Pi / 4',
        };
        const id = component.getRowId(item);
        expect(id).toBe('2023-06-23T10_11_00-Raspberry_Pi___4');
      });
    });

    describe('filterCleared', () => {
      it('should update searchQuery and call store.setFilteredValues', () => {
        const filters: Filters = {
          deviceInfo: '',
          deviceFirmware: '',
          assessmentType: '',
          results: [],
          dateRange: '',
          quickSearch: ['searchKeyword'],
          location: '',
          linuxEnv: '',
          pythonVersion: '',
          kernel: '',
        };

        component.filterCleared(filters);

        expect(component.searchQuery).toBe('searchKeyword');
        expect(mockReportsStore.setFilteredValues).toHaveBeenCalledWith(
          filters
        );
      });

      it('should fallback to empty searchQuery if quickSearch is missing in filters', () => {
        const filters = {
          deviceInfo: '',
          deviceFirmware: '',
          results: [],
          dateRange: '',
        };

        component.filterCleared(filters as unknown as Filters);

        expect(component.searchQuery).toBe('');
        expect(mockReportsStore.setFilteredValues).toHaveBeenCalledWith(
          filters as unknown as Filters
        );
      });
    });

    describe('selectRow and trackByStarted', () => {
      it('selectRow should call store.setSelectedRow', () => {
        const row = {} as HistoryTestrun;
        component.selectRow(row);
        expect(mockReportsStore.setSelectedRow).toHaveBeenCalledWith(row);
      });

      it('trackByStarted should return started date of item', () => {
        expect(component.trackByStarted(0, FORMATTED_HISTORY[0])).toBe(
          FORMATTED_HISTORY[0].started
        );
      });
    });

    describe('Metadata helper methods', () => {
      it('should return location from host object', () => {
        expect(component.getLocation(HISTORY[0])).toBe(
          'Data Center Alpha - Rack 12, Bay B'
        );

        const itemWithoutHost = {
          ...HISTORY[0],
          host: null,
        } as HistoryTestrun;
        expect(component.getLocation(itemWithoutHost)).toBeUndefined();
      });

      it('should return linux_env from host object', () => {
        expect(component.getLinuxEnv(HISTORY[0])).toBe(
          'Ubuntu 24.04 LTS (x86_64)'
        );

        const itemWithoutHost = {
          ...HISTORY[0],
          host: null,
        } as HistoryTestrun;
        expect(component.getLinuxEnv(itemWithoutHost)).toBeUndefined();
      });

      it('should return kernel from device object', () => {
        expect(component.getKernel(HISTORY[0])).toBe('Linux 6.8.0-40-generic');

        const itemWithoutDevice = {
          ...HISTORY[0],
          device: null,
        } as unknown as HistoryTestrun;
        expect(component.getKernel(itemWithoutDevice)).toBeUndefined();
      });

      it('should return python_version from host object', () => {
        expect(component.getPythonVersion(HISTORY[0])).toBe('3.11.2');

        const itemWithoutHost = {
          ...HISTORY[0],
          host: null,
        } as HistoryTestrun;
        expect(component.getPythonVersion(itemWithoutHost)).toBeUndefined();
      });
    });

    describe('Pagination and Responsive Page Size', () => {
      it('should calculate page size based on width breakpoints', () => {
        const mockMatched = (query: string): boolean =>
          query === Breakpoints.XSmall;
        expect(component.calculatePageSizeFromQueries(mockMatched)).toBe(
          SCREEN_SIZE_PAGE_SIZES.XSmall
        );

        const mockSmall = (query: string): boolean =>
          query === Breakpoints.Small;
        expect(component.calculatePageSizeFromQueries(mockSmall)).toBe(
          SCREEN_SIZE_PAGE_SIZES.Small
        );

        const mockMedium = (query: string): boolean =>
          query === Breakpoints.Medium;
        expect(component.calculatePageSizeFromQueries(mockMedium)).toBe(
          SCREEN_SIZE_PAGE_SIZES.Medium
        );

        const mockLarge = (query: string): boolean =>
          query === Breakpoints.Large;
        expect(component.calculatePageSizeFromQueries(mockLarge)).toBe(
          SCREEN_SIZE_PAGE_SIZES.Large
        );

        const mockXLarge = (query: string): boolean =>
          query === Breakpoints.XLarge;
        expect(component.calculatePageSizeFromQueries(mockXLarge)).toBe(
          SCREEN_SIZE_PAGE_SIZES.XLarge
        );
      });

      it('should adjust page size based on screen height', () => {
        const matchLarge = (query: string): boolean =>
          query === Breakpoints.Large;

        expect(component.calculatePageSizeFromQueries(matchLarge, 500)).toBe(3);
        expect(component.calculatePageSizeFromQueries(matchLarge, 700)).toBe(5);
        expect(component.calculatePageSizeFromQueries(matchLarge, 850)).toBe(8);
        expect(component.calculatePageSizeFromQueries(matchLarge, 1000)).toBe(
          11
        );
        expect(component.calculatePageSizeFromQueries(matchLarge, 1200)).toBe(
          14
        );
      });

      it('should calculate page size based on container height when available', () => {
        const matchLarge = (query: string): boolean =>
          query === Breakpoints.Large;

        expect(
          component.calculatePageSizeFromQueries(matchLarge, 950, 622)
        ).toBe(9);
        expect(
          component.calculatePageSizeFromQueries(matchLarge, 1200, 746)
        ).toBe(12);
        expect(
          component.calculatePageSizeFromQueries(matchLarge, 600, 300)
        ).toBe(3);
      });

      it('should return larger size on extra large screen with large height', () => {
        const matchXLarge = (query: string): boolean =>
          query === Breakpoints.XLarge;
        expect(component.calculatePageSizeFromQueries(matchXLarge, 1200)).toBe(
          15
        );
      });

      it('#updatePageSize should update pageSize and call _changePageSize on paginator', () => {
        const mockPaginator = {
          pageSize: 10,
          _changePageSize: jasmine.createSpy('_changePageSize'),
        } as unknown as MatPaginator;
        spyOn(component, 'paginator').and.returnValue(mockPaginator);

        component.updatePageSize(20);

        expect(component.pageSize).toBe(20);
        expect(mockPaginator.pageSize).toBe(20);
        expect(
          (mockPaginator as unknown as { _changePageSize: jasmine.Spy })
            ._changePageSize
        ).toHaveBeenCalledWith(20);
      });

      it('#onPageChange should announce results range and page', () => {
        const pageEvent: PageEvent = {
          pageIndex: 0,
          pageSize: 10,
          length: 485,
        };

        component.onPageChange(pageEvent);

        expect(mockLiveAnnouncer.announce).toHaveBeenCalledWith(
          'Showing results 1 to 10 of 485, page 1 of 49',
          'polite'
        );
      });

      it('#onPageChange should announce "No results found" when length is 0', () => {
        const pageEvent: PageEvent = {
          pageIndex: 0,
          pageSize: 10,
          length: 0,
        };

        component.onPageChange(pageEvent);

        expect(mockLiveAnnouncer.announce).toHaveBeenCalledWith(
          'No results found',
          'polite'
        );
      });

      it('#onPageChange should update pageSize and prevent automatic resize override when user selects page size', () => {
        const pageEvent: PageEvent = {
          pageIndex: 0,
          pageSize: 25,
          length: 100,
        };

        component.onPageChange(pageEvent);

        expect(component.pageSize).toBe(25);

        // evaluateScreenSize should not override user-selected page size
        component.evaluateScreenSize();
        expect(component.pageSize).toBe(25);
      });

      it('#onWindowResize should invoke evaluateScreenSize', () => {
        spyOn(component, 'evaluateScreenSize');
        component.onWindowResize();
        expect(component.evaluateScreenSize).toHaveBeenCalled();
      });
    });
  });

  describe('DOM tests', () => {
    describe('data is not fetched', () => {
      beforeEach(() => {
        component.viewModel$ = getViewModel(DATA_SOURCE_INITIAL_VALUE, false);
        component.ngOnInit();
      });

      it('should have empty page if data not fetched yet', () => {
        const empty = compiled.querySelector('.results-content-empty');
        const table = compiled.querySelector('table');

        expect(table).toBeNull();
        expect(empty).toBeNull();
      });
    });

    describe('with no devices', () => {
      beforeEach(() => {
        component.viewModel$ = getViewModel(DATA_SOURCE_INITIAL_VALUE, true);
        component.ngOnInit();
        fixture.detectChanges();
      });

      it('should have empty message', () => {
        const empty = compiled.querySelector('.history-content-empty');
        expect(empty).toBeTruthy();
      });
    });

    describe('with devices', () => {
      beforeEach(() => {
        component.viewModel$ = getViewModel(
          DATA_SOURCE_INITIAL_VALUE_NOT_EMPTY,
          true
        );

        mockService.getResultClass.and.returnValue({
          green: false,
          red: true,
          blue: false,
          cyan: false,
          grey: false,
        });
        component.ngOnInit();
        fixture.detectChanges();
      });

      it('should have data table', () => {
        const table = compiled.querySelector('table');

        expect(table).toBeTruthy();
      });

      it('should have addition valid class on table cell "Status"', () => {
        const statusResultEl = compiled.querySelector('.cell-result-text');

        expect(statusResultEl?.classList).toContain('red');
      });

      it('should have report pdf link', () => {
        const link = compiled.querySelector('app-download-report-pdf');

        expect(link).toBeTruthy();
      });

      it('should name the report pdf link by its action, file type, and testrun', () => {
        const link = compiled.querySelector(
          'td.mat-column-report a.download-report-link'
        ) as HTMLAnchorElement;

        expect(link.getAttribute('aria-label')).toBe(
          'Download PDF report for Testrun # Delta 03-DIN-SRC 1.2.2 23 Jun 2023 10:11'
        );
      });

      it('should have report zip link', () => {
        const link = compiled.querySelector('app-download-report-zip');

        expect(link).toBeTruthy();
      });

      it('should download the ZIP file of a report under the name of its PDF report', async () => {
        mockService.getReportLink.and.callFake(url => url);
        const actions = compiled.querySelector(
          'td.mat-column-report'
        ) as HTMLElement;
        const pdfReportLink = actions.querySelector(
          'a.download-report-link'
        ) as HTMLAnchorElement;

        (
          actions.querySelector('app-download-report-zip') as HTMLElement
        ).click();
        await fixture.whenStable();
        (
          document.querySelector(
            'app-download-zip-modal .download-button'
          ) as HTMLButtonElement
        ).click();
        await fixture.whenStable();

        expect(mockService.downloadZip).toHaveBeenCalledOnceWith(
          '/export/123',
          '',
          'delta_03-din-src_1.2.2_compliant_23_jun_2023_10:11'
        );
        expect(pdfReportLink.download).toBe(
          'delta_03-din-src_1.2.2_compliant_23_jun_2023_10:11'
        );
      });

      it('should have search component', () => {
        const search = compiled.querySelector('app-search');

        expect(search).toBeTruthy();
      });

      it('should have empty state when no data satisfy filters', () => {
        const dataSource = DATA_SOURCE_FOR_EMPTY_FILTERS;
        dataSource.filter = JSON.stringify({
          deviceInfo: 'some not existing data',
          deviceFirmware: 'some not existing data',
          results: [],
          dateRange: '',
        });

        component.viewModel$ = getViewModel(dataSource, true);

        fixture.detectChanges();
        const emptyMessage = compiled.querySelector(
          '.results-content-filter-empty'
        );

        expect(emptyMessage).toBeTruthy();
      });

      it('should select row on row click', () => {
        const row = window.document.querySelector('tbody tr') as HTMLElement;

        row.click();

        expect(mockReportsStore.setSelectedRow).toHaveBeenCalled();
      });

      it('should render detail row with spacer cell and expanded detail cell with accessibility attributes', () => {
        const detailRow = compiled.querySelector('tr.detail-row');
        const spacerCell = detailRow?.querySelector(
          '.expanded-detail-spacer-cell'
        );
        const detailCell = detailRow?.querySelector('.expanded-detail-cell');
        const metadataDetail = detailRow?.querySelector(
          '.metadata-accordion-detail'
        );
        const metadataGrid = detailRow?.querySelector('dl.metadata-grid');
        const expandButton = compiled.querySelector('.expand-row-button');

        expect(detailRow).toBeTruthy();
        expect(spacerCell).toBeTruthy();
        expect(detailCell).toBeTruthy();
        expect(metadataDetail).toBeTruthy();
        expect(metadataGrid).toBeTruthy();
        expect(detailCell?.getAttribute('colspan')).toBe('6');
        expect(expandButton?.getAttribute('aria-expanded')).toBe('false');
        expect(metadataDetail?.getAttribute('role')).toBe('region');
        expect(expandButton?.getAttribute('aria-controls')).toBeTruthy();
      });

      it('should add expanded-row class to detail row when row is expanded', () => {
        const detailRow = compiled.querySelector('tr.detail-row');
        expect(detailRow?.classList).not.toContain('expanded-row');

        component.toggleRowExpand(DATA_SOURCE_INITIAL_VALUE_NOT_EMPTY.data[0]);
        fixture.detectChanges();

        expect(detailRow?.classList).toContain('expanded-row');
      });

      describe('metadata detail rows in the accessibility tree (WCAG 1.3.1, 4.1.2)', () => {
        const reportCount = FORMATTED_HISTORY.length;

        /**
         * Whether assistive technology perceives the element. Browsers leave
         * out elements that are not rendered (`hidden`, `display: none`) or
         * are inside `aria-hidden="true"`, but keep a rendered row of zero
         * height, which screen readers count as a blank row.
         */
        function isExposed(element: Element): boolean {
          return (
            element.checkVisibility({ visibilityProperty: true }) &&
            !element.closest('[aria-hidden="true"]')
          );
        }

        /** Table rows, header row included, that screen readers count. */
        function exposedRows(): HTMLTableRowElement[] {
          return Array.from(
            compiled.querySelectorAll<HTMLTableRowElement>('table tr')
          ).filter(isExposed);
        }

        /** The metadata row that a report's expand button controls. */
        function detailRowOf(expandButton: HTMLElement): HTMLTableRowElement {
          const regionId = expandButton.getAttribute('aria-controls');
          return compiled
            .querySelector(`[id="${regionId}"]`)
            ?.closest('tr') as HTMLTableRowElement;
        }

        it('should count one row per report, plus the header row, while metadata is collapsed', () => {
          // Each report still renders its metadata row, ready to expand.
          expect(compiled.querySelectorAll('tr.detail-row').length).toBe(
            reportCount
          );

          expect(exposedRows().length)
            .withContext('header row + one row per report, not 2N + 1 rows')
            .toBe(reportCount + 1);
        });

        it('should not expose blank rows or empty metadata cells while metadata is collapsed', () => {
          const blankRows = exposedRows().filter(row => !row.innerText.trim());
          const detailCells = Array.from(
            compiled.querySelectorAll<HTMLElement>('tr.detail-row td')
          );

          expect(blankRows.length).withContext('blank rows').toBe(0);
          expect(detailCells.length).toBe(2 * reportCount);
          expect(detailCells.filter(isExposed).length)
            .withContext('cells of collapsed metadata rows')
            .toBe(0);
        });

        it('should expose the metadata row of a report only while it is expanded', () => {
          const expandButton = compiled.querySelector(
            '.expand-row-button'
          ) as HTMLButtonElement;
          const detailRow = detailRowOf(expandButton);
          const region = detailRow.querySelector(
            '[role="region"]'
          ) as HTMLElement;

          expandButton.click();
          fixture.detectChanges();

          expect(expandButton.getAttribute('aria-expanded')).toBe('true');
          expect(isExposed(detailRow)).withContext('expanded row').toBeTrue();
          expect(isExposed(region)).withContext('expanded region').toBeTrue();
          expect(region.getAttribute('aria-label')).toBe(
            'Metadata details for Delta 03-DIN-SRC'
          );
          expect(detailRow.innerText).toContain(
            'Data Center Alpha - Rack 12, Bay B'
          );
          expect(exposedRows().length)
            .withContext('header row + reports + the expanded metadata row')
            .toBe(reportCount + 2);

          expandButton.click();
          fixture.detectChanges();

          expect(expandButton.getAttribute('aria-expanded')).toBe('false');
          expect(isExposed(detailRow)).withContext('collapsed row').toBeFalse();
          expect(exposedRows().length)
            .withContext('header row + one row per report')
            .toBe(reportCount + 1);
        });
      });

      it('should render metadata values when present', () => {
        const detailRow = compiled.querySelector('tr.detail-row');
        const metaValues = detailRow?.querySelectorAll('.meta-value');
        expect(metaValues?.length).toBeGreaterThanOrEqual(4);
      });

      it('should render "Could not fetch details" with error icon when metadata is missing', () => {
        const itemWithoutMeta = {
          ...DATA_SOURCE_INITIAL_VALUE_NOT_EMPTY.data[0],
          host: null,
          location: null,
          device: {
            ...DATA_SOURCE_INITIAL_VALUE_NOT_EMPTY.data[0].device,
            kernel: undefined,
            location: undefined,
            linux_env: undefined,
          },
          kernel: null,
          linux_env: null,
          python_version: null,
        } as HistoryTestrun;

        expect(component.getLocation(itemWithoutMeta)).toBeFalsy();
        expect(component.getLinuxEnv(itemWithoutMeta)).toBeFalsy();
        expect(component.getKernel(itemWithoutMeta)).toBeFalsy();
        expect(component.getPythonVersion(itemWithoutMeta)).toBeFalsy();
      });

      it('should render mat-paginator with accessible attributes', () => {
        const paginator = compiled.querySelector('mat-paginator');
        expect(paginator).toBeTruthy();
        expect(paginator?.getAttribute('aria-label')).toBe(
          'Select page of reports'
        );
      });

      it('should hide page size dropdown on mat-paginator', () => {
        const paginator = component.paginator();
        expect(paginator?.hidePageSize).toBeTrue();
        const pageSizeContainer = compiled.querySelector(
          '.mat-mdc-paginator-page-size'
        );
        expect(pageSizeContainer).toBeNull();
      });

      it('should hide paginator when there is no data', () => {
        const emptyDataSource = new MatTableDataSource<HistoryTestrun>([]);
        component.viewModel$ = getViewModel(emptyDataSource, true);
        fixture.detectChanges();

        const paginator = compiled.querySelector('mat-paginator');
        expect(paginator?.classList).toContain('hidden');
      });

      it('should paginate items when results exceed page size', () => {
        const manyItems: HistoryTestrun[] = Array.from(
          { length: 25 },
          (_, i) => ({
            ...FORMATTED_HISTORY[0],
            started: `2023-06-${(i + 1).toString().padStart(2, '0')}T10:11:00.123Z`,
            deviceInfo: `Device ${i + 1}`,
          })
        );
        const manyDataSource = new MatTableDataSource<HistoryTestrun>(
          manyItems
        );
        component.viewModel$ = getViewModel(manyDataSource, true);
        component.pageSize = 10;
        fixture.detectChanges();

        const paginator = component.paginator();
        if (paginator) {
          manyDataSource.paginator = paginator;
          fixture.detectChanges();
        }

        const renderedRows = compiled.querySelectorAll(
          'tbody tr:not(.detail-row)'
        );
        expect(renderedRows.length).toBe(10);
      });
    });
  });

  describe('filter dialog accessibility (WCAG 1.3.1, 4.1.2)', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    afterEach(() => {
      component.dialog.closeAll();
    });

    /** Opens a filter dialog and returns its `role="dialog"` element. */
    async function openFilterDialog(
      filter: FilterName,
      title: FilterTitle
    ): Promise<HTMLElement> {
      // Opened in the Angular zone, as from a click, so that the dialog renders.
      TestBed.inject(NgZone).run(() =>
        component.openFilterDialog(new ElementRef(null), filter, title)
      );
      // `mat-dialog-title` registers its id with the dialog in a microtask.
      await fixture.whenStable();
      return document.querySelector(
        '.filter-form-dialog mat-dialog-container'
      ) as HTMLElement;
    }

    it('should mark the filter dialog as modal', async () => {
      const dialog = await openFilterDialog(
        FilterName.Started,
        FilterTitle.Started
      );

      expect(dialog.getAttribute('role')).toBe('dialog');
      expect(dialog.getAttribute('aria-modal')).toBe('true');
    });

    (
      [
        [FilterName.Started, FilterTitle.Started],
        [FilterName.DeviceInfo, FilterTitle.DeviceInfo],
        [FilterName.Results, FilterTitle.Results],
      ] as const
    ).forEach(([filter, title]) => {
      it(`should name the "${title}" dialog by its visible heading`, async () => {
        const dialog = await openFilterDialog(filter, title);
        const heading = dialog.querySelector('h2') as HTMLElement;

        expect(textOfIdRefs(dialog.getAttribute('aria-labelledby'))).toBe(
          title
        );
        expect(dialog.getAttribute('aria-labelledby')).toBe(heading.id);
        // A generic static name, e.g. "Filters", would override the heading.
        expect(dialog.hasAttribute('aria-label')).toBeFalse();
      });
    });

    it('should keep the assessment type options reachable in the modal dialog', async () => {
      const dialog = await openFilterDialog(
        FilterName.AssessmentType,
        FilterTitle.AssessmentType
      );
      const select = dialog.querySelector('mat-select') as HTMLElement;

      (dialog.querySelector('.mat-mdc-select-trigger') as HTMLElement).click();
      await fixture.whenStable();

      // Some screen readers hide content outside an `aria-modal` dialog, so
      // the dialog owns the options panel that renders in another overlay.
      const panelId = `${select.id}-panel`;
      expect(idRefsOf(dialog, 'aria-owns')).toContain(panelId);
      expect(document.getElementById(panelId)?.getAttribute('role')).toBe(
        'listbox'
      );
    });
  });

  describe('filter menu and filter dialog focus (WCAG 2.1.1, 2.4.3)', () => {
    let filterButton: HTMLButtonElement;

    beforeEach(() => {
      component.viewModel$ = getViewModel(
        DATA_SOURCE_INITIAL_VALUE_NOT_EMPTY,
        true
      );
      fixture.detectChanges();
      filterButton = compiled.querySelector(
        'app-search .filter-button'
      ) as HTMLButtonElement;
    });

    afterEach(() => {
      component.dialog.closeAll();
    });

    /**
     * Chooses a filter from the "Filter reports" menu the way keyboard users
     * do, and returns the `role="dialog"` element of the filter dialog.
     */
    async function chooseFilter(name: FilterItem): Promise<HTMLElement> {
      filterButton.focus();
      filterButton.click(); // Enter or Space on a button clicks it.
      fixture.detectChanges();
      await fixture.whenStable();
      const item = Array.from(
        document.querySelectorAll<HTMLElement>(
          '.search-filter-menu [role="menuitem"]'
        )
      ).find(
        menuItem =>
          menuItem
            .querySelector('.mat-mdc-menu-item-text')
            ?.textContent?.trim() === name
      ) as HTMLElement;
      item.focus(); // Reached with the arrow keys.
      item.click(); // Enter on a menu item clicks it.
      fixture.detectChanges();
      await fixture.whenStable();
      return document.querySelector(
        '.filter-form-dialog mat-dialog-container'
      ) as HTMLElement;
    }

    it('should close the filter menu while the filter dialog is open', async () => {
      const dialog = await chooseFilter(FilterItem.DeviceInfo);

      expect(dialog.getAttribute('role')).toBe('dialog');
      expect(document.querySelector('[role="menu"]'))
        .withContext('a menu left open alongside the modal dialog')
        .toBeNull();
      expect(filterButton.getAttribute('aria-expanded')).toBe('false');
      expect(dialog.contains(document.activeElement))
        .withContext('focus moves into the dialog')
        .toBeTrue();
    });

    [
      {
        action: 'Ok',
        closeDialog: (dialog: HTMLElement) => {
          const input = dialog.querySelector('input') as HTMLInputElement;
          input.value = 'Pixel';
          input.dispatchEvent(new Event('input'));
          fixture.detectChanges();
          (
            dialog.querySelector('.confirm-button') as HTMLButtonElement
          ).click();
        },
      },
      {
        action: 'Cancel',
        closeDialog: (dialog: HTMLElement) =>
          (dialog.querySelector('.cancel-button') as HTMLButtonElement).click(),
      },
      {
        action: 'Escape',
        closeDialog: (dialog: HTMLElement) =>
          dialog.dispatchEvent(
            new KeyboardEvent('keydown', {
              key: 'Escape',
              code: 'Escape',
              bubbles: true,
            })
          ),
      },
    ].forEach(({ action, closeDialog }) => {
      it(`should return focus to "Filter reports" when ${action} closes the filter dialog`, async () => {
        const dialog = await chooseFilter(FilterItem.DeviceInfo);

        closeDialog(dialog);
        fixture.detectChanges();
        await fixture.whenStable();

        expect(document.querySelector('.filter-form-dialog')).toBeNull();
        expect(document.querySelector('[role="menu"]'))
          .withContext('focus must not return into the filter menu')
          .toBeNull();
        expect(document.activeElement).toBe(filterButton);
      });
    });

    it('should apply the filter confirmed with Ok', async () => {
      const dialog = await chooseFilter(FilterItem.DeviceInfo);
      const input = dialog.querySelector('input') as HTMLInputElement;
      input.value = 'Pixel';
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      (dialog.querySelector('.confirm-button') as HTMLButtonElement).click();
      await fixture.whenStable();

      expect(
        mockReportsStore.setFilteredValuesDeviceInfo
      ).toHaveBeenCalledOnceWith('Pixel');
    });
  });
});

/** IDs referenced by an ID reference list attribute, e.g. `aria-owns`. */
function idRefsOf(element: Element, attribute: string): string[] {
  return (element.getAttribute(attribute) ?? '').split(/\s+/).filter(Boolean);
}

/** Text of the elements referenced by an `aria-labelledby`/`aria-describedby` value. */
function textOfIdRefs(idRefs: string | null): string {
  return (idRefs ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map(id => document.getElementById(id)?.textContent?.trim() ?? '')
    .join(' ');
}
