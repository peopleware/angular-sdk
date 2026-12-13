import { ChangeDetectionStrategy, Component, signal, ViewChild, WritableSignal } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { ColumnType } from './columns/column'
import { PpwTableOptions } from './options/table-options'

import { TableComponent } from './table.component'
import { PpwTableModule } from './table.module'
import { providePpwcodeCommonComponents } from '../providers'

export interface PeriodicElement extends Record<string, unknown> {
    name: string
    position: number
    weight: number
    symbol: string
    jsDate: Date
}

const MOCK_ELEMENT_DATA = [
    {
        position: 1,
        name: 'Hydrogen',
        weight: 1.0079,
        symbol: 'H',
        jsDate: new Date(2023, 0, 1)
    },
    {
        position: 2,
        name: 'Helium',
        weight: 4.0026,
        symbol: 'He',
        jsDate: new Date(2023, 1, 1)
    },
    {
        position: 3,
        name: 'Lithium',
        weight: 6.941,
        symbol: 'Li',
        jsDate: new Date(2023, 2, 1)
    },
    {
        position: 4,
        name: 'Beryllium',
        weight: 9.0122,
        symbol: 'Be',
        jsDate: new Date(2023, 3, 1)
    },
    {
        position: 5,
        name: 'Boron',
        weight: 10.811,
        symbol: 'B',
        jsDate: new Date(2023, 4, 1)
    },
    {
        position: 6,
        name: 'Carbon',
        weight: 12.0107,
        symbol: 'C',
        jsDate: new Date(2023, 5, 1)
    },
    {
        position: 7,
        name: 'Nitrogen',
        weight: 14.0067,
        symbol: 'N',
        jsDate: new Date(2023, 6, 1)
    },
    {
        position: 8,
        name: 'Oxygen',
        weight: 15.9994,
        symbol: 'O',
        jsDate: new Date(2023, 7, 1)
    },
    {
        position: 9,
        name: 'Fluorine',
        weight: 18.9984,
        symbol: 'F',
        jsDate: new Date(2023, 8, 1)
    },
    {
        position: 10,
        name: 'Neon',
        weight: 20.1797,
        symbol: 'Ne',
        jsDate: new Date(2023, 9, 1)
    }
]

export function getJsDateFormatter(): (value: Date) => string {
    return (value: Date) => value.toDateString()
}

@Component({
    template: `
        <ppw-table
            [data]="data()"
            [trackBy]="trackBy"
            [footerData]="footerData()"
            [options]="options()"
            [expandable]="expandable()"
            [expandableTemplate]="expandableTemplate"
        >
            @for (column of columns(); track column) {
                <ppw-column
                    [name]="column.name"
                    [label]="column.label"
                    [type]="column.type"
                    [valueRetrieval]="column.valueRetrieval"
                    [dateFormatFn]="column.dateFormatter"
                    [disableSortClear]="column.disableSortClear"
                ></ppw-column>
            }

            <ng-template #expandableTemplate let-record>
                <div class="expanded-content">Expanded {{ record.name }}</div>
            </ng-template>
        </ppw-table>
    `,
    imports: [PpwTableModule],
    changeDetection: ChangeDetectionStrategy.OnPush
})
class TestTableComponent {
    @ViewChild(TableComponent, { static: true }) tableComponent!: TableComponent<PeriodicElement>

    public columns: WritableSignal<
        Array<{
            name: string
            label: string
            type: ColumnType
            valueRetrieval?: string | ((record: PeriodicElement) => unknown)
            dateFormatter?: (value: PeriodicElement) => string
            disableSortClear?: boolean
        }>
    > = signal([
        { name: 'elementName', label: 'Element name', type: ColumnType.Text, valueRetrieval: 'name' },
        { name: 'symbol', label: 'Symbol', type: ColumnType.Text }
    ])
    public data: WritableSignal<Array<PeriodicElement>> = signal(MOCK_ELEMENT_DATA)
    public trackBy = (index: number, record: PeriodicElement) => record.position
    public footerData: WritableSignal<Record<string, unknown> | undefined> = signal(undefined)
    public readonly options = signal<PpwTableOptions<PeriodicElement> | undefined>(undefined)
    public expandable: WritableSignal<boolean> = signal(false)
}

describe('TableComponent', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let tableComponent: TableComponent<any>
    let fixture: ComponentFixture<TestTableComponent>

    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [TestTableComponent],
            providers: [provideTranslateService({})]
        })

        fixture = TestBed.createComponent(TestTableComponent)
        fixture.componentInstance.data.set([...MOCK_ELEMENT_DATA])
        tableComponent = (fixture.componentInstance as TestTableComponent).tableComponent
        fixture.detectChanges()
    })

    it('should show initial value', () => {
        const testData = (tableComponent.data() as Array<Record<string, unknown>>)[3]
        expect(tableComponent.dataSource().data[3].initialRecord).toBe(testData)
        expect(tableComponent.dataSource().data[3].mappedValues['elementName']).toBe('Beryllium')
        expect(tableComponent.dataSource().data[3].mappedValues['symbol']).toBe('Be')
    })

    it('should not crash when both expandable and footerData are enabled', async () => {
        fixture.componentInstance.expandable.set(true)
        fixture.componentInstance.footerData.set({
            elementName: 'Total',
            symbol: 'ALL'
        })
        fixture.detectChanges()
        await fixture.whenStable()

        expect(tableComponent.columnNames()).toContain('expand')
        const table = fixture.nativeElement.querySelector('table')
        expect(table).toBeTruthy()
        const rows = fixture.nativeElement.querySelectorAll('tr')
        expect(rows.length).toBeGreaterThan(0)
    })

    it.each([
        { header: true, footer: false },
        { header: false, footer: true }
    ])('should set sticky rows independently for header=$header and footer=$footer', async ({ header, footer }) => {
        const footerFixture = TestBed.createComponent(TestTableComponent)
        footerFixture.componentInstance.footerData.set({ symbol: 'ALL' })
        footerFixture.componentInstance.options.set({ header: { sticky: header }, footer: { sticky: footer } })
        footerFixture.detectChanges()
        await footerFixture.whenStable()

        const table: HTMLTableElement = footerFixture.nativeElement.querySelector('table')
        expect(table.querySelector('thead th')?.classList.contains('mat-mdc-table-sticky')).toBe(header)
        expect(table.querySelector('tfoot td')?.classList.contains('mat-mdc-table-sticky')).toBe(footer)
    })

    it('should use the default expand row translation', async () => {
        fixture.componentInstance.expandable.set(true)
        fixture.detectChanges()
        await fixture.whenStable()

        const expandButton = fixture.nativeElement.querySelector('.ppw-table-expand-toggle-button')

        expect(expandButton.getAttribute('aria-label')).toBe('Expand row')
    })

    it('should detect column changes', async () => {
        fixture.componentInstance.columns.update((cols) => {
            const [firstColumn, , ...restColumns] = cols
            return [
                firstColumn,
                {
                    name: 'testName',
                    label: 'testLabel',
                    type: ColumnType.Text,
                    valueRetrieval: 'symbol'
                },
                ...restColumns
            ]
        })
        await fixture.whenStable()

        expect(tableComponent.columnNames()[1]).toBe('testName')
        expect(tableComponent.dataSource().data[3].mappedValues['symbol']).toBe(undefined)
        expect(tableComponent.dataSource().data[3].mappedValues['testName']).toBe('Be')
    })

    it('should detect row changes', () => {
        const testObj = {
            name: 'test',
            symbol: 'T',
            weight: 2.023,
            position: 11,
            jsDate: new Date(2024, 10, 1)
        }
        const newData = [...fixture.componentInstance.data(), testObj]
        fixture.componentInstance.data.set(newData)
        fixture.detectChanges()

        expect(tableComponent.dataSource().data[10].initialRecord).toBe(testObj)
    })

    it('should map undefined text column property', async () => {
        fixture.componentInstance.columns.update((cols) => {
            return [
                ...cols,
                { name: 'weight', label: 'Weight', type: ColumnType.Text },
                {
                    name: 'weightFromUndefinedProp',
                    label: 'Weight',
                    type: ColumnType.Text
                }
            ]
        })
        await fixture.whenStable()

        expect(tableComponent.columnNames()).toEqual(['elementName', 'symbol', 'weight', 'weightFromUndefinedProp'])
        expect(tableComponent.dataSource().data[3].mappedValues['weight']).toBe(9.0122)
        expect(tableComponent.dataSource().data[3].mappedValues['weightFromUndefinedProp']).toBe(undefined)
    })

    it('should map string text column property', async () => {
        fixture.componentInstance.columns.update((cols) => {
            return [
                ...cols,
                {
                    name: 'weight',
                    label: 'Weight',
                    type: ColumnType.Text,
                    valueRetrieval: 'string'
                },
                {
                    name: 'weightFromProp',
                    label: 'Weight',
                    type: ColumnType.Text,
                    valueRetrieval: 'weight'
                }
            ]
        })
        await fixture.whenStable()

        expect(tableComponent.columnNames()).toEqual(['elementName', 'symbol', 'weight', 'weightFromProp'])
        expect(tableComponent.dataSource().data[3].mappedValues['weight']).toBe(undefined)
        expect(tableComponent.dataSource().data[3].mappedValues['weightFromProp']).toBe(9.0122)
    })

    it('should map function text column property', async () => {
        fixture.componentInstance.columns.update((cols) => {
            return [
                ...cols,
                {
                    name: 'weight',
                    label: 'Weight',
                    type: ColumnType.Text,
                    valueRetrieval: (record: PeriodicElement) => record.weight.toFixed(2)
                }
            ]
        })
        await fixture.whenStable()

        expect(tableComponent.columnNames()).toEqual(['elementName', 'symbol', 'weight'])
        expect(tableComponent.dataSource().data[3].mappedValues['weight']).toBe('9.01')
    })

    it('should map undefined number column property', async () => {
        fixture.componentInstance.columns.update((cols) => {
            return [
                ...cols,
                {
                    name: 'weight',
                    label: 'Weight',
                    type: ColumnType.Number
                },
                {
                    name: 'weightFromUndefinedProp',
                    label: 'Weight',
                    type: ColumnType.Number
                }
            ]
        })
        await fixture.whenStable()

        expect(tableComponent.columnNames()).toEqual(['elementName', 'symbol', 'weight', 'weightFromUndefinedProp'])
        expect(tableComponent.dataSource().data[3].mappedValues['weight']).toBe(9.0122)
        expect(tableComponent.dataSource().data[3].mappedValues['weightFromUndefinedProp']).toBe(undefined)
    })

    it('should map string number column property', async () => {
        fixture.componentInstance.columns.update((cols) => {
            return [
                ...cols,
                {
                    name: 'weight',
                    label: 'Weight',
                    type: ColumnType.Number,
                    valueRetrieval: 'number'
                },
                {
                    name: 'weightFromProp',
                    label: 'Weight',
                    type: ColumnType.Number,
                    valueRetrieval: 'weight'
                }
            ]
        })
        await fixture.whenStable()

        expect(tableComponent.columnNames()).toEqual(['elementName', 'symbol', 'weight', 'weightFromProp'])
        expect(tableComponent.dataSource().data[3].mappedValues['weight']).toBe(undefined)
        expect(tableComponent.dataSource().data[3].mappedValues['weightFromProp']).toBe(9.0122)
    })

    it('should map function number column property', async () => {
        fixture.componentInstance.columns.update((cols) => {
            return [
                ...cols,
                {
                    name: 'weight',
                    label: 'Weight',
                    type: ColumnType.Number,
                    valueRetrieval: (record: PeriodicElement) => Number(record.weight.toFixed(2))
                }
            ]
        })
        await fixture.whenStable()

        expect(tableComponent.columnNames()).toEqual(['elementName', 'symbol', 'weight'])
        expect(tableComponent.dataSource().data[3].mappedValues['weight']).toBe(9.01)
    })

    it('should format timestamp zero and skip null and undefined dates', async () => {
        fixture.componentInstance.data.set([
            { ...MOCK_ELEMENT_DATA[0], timestamp: 0 },
            { ...MOCK_ELEMENT_DATA[1], timestamp: null },
            { ...MOCK_ELEMENT_DATA[2], timestamp: undefined }
        ])
        fixture.componentInstance.columns.set([
            { name: 'timestamp', label: 'Timestamp', type: ColumnType.Date, dateFormatter: String }
        ])
        await fixture.whenStable()

        expect(tableComponent.dataSource().data.map((row) => row.mappedValues['timestamp'])).toEqual([
            '0',
            undefined,
            undefined
        ])
    })

    it('should map undefined js date column property', async () => {
        fixture.componentInstance.columns.update((cols) => {
            return [
                ...cols,
                {
                    name: 'jsDate',
                    label: 'jsTestDate',
                    type: ColumnType.Date,
                    dateFormatter: getJsDateFormatter() as (value: unknown) => string
                },
                {
                    name: 'jsDateFromUndefinedProp',
                    label: 'jsTestDate',
                    type: ColumnType.Date,
                    dateFormatter: getJsDateFormatter() as (value: unknown) => string
                }
            ]
        })
        await fixture.whenStable()

        expect(tableComponent.columnNames()).toEqual(['elementName', 'symbol', 'jsDate', 'jsDateFromUndefinedProp'])
        expect(tableComponent.dataSource().data[3].mappedValues['jsDate']).toBe('Sat Apr 01 2023')
        expect(tableComponent.dataSource().data[3].mappedValues['jsDateFromUndefinedProp']).toBe(undefined)
    })

    it('should map string js date column property', async () => {
        fixture.componentInstance.columns.update((cols) => {
            return [
                ...cols,
                {
                    name: 'jsDate',
                    label: 'jsDate',
                    type: ColumnType.Date,
                    dateFormatter: getJsDateFormatter() as (value: unknown) => string,
                    valueRetrieval: 'date'
                },
                {
                    name: 'jsDateFromProp',
                    label: 'jsDateFromProp',
                    type: ColumnType.Date,
                    dateFormatter: getJsDateFormatter() as (value: unknown) => string,
                    valueRetrieval: 'jsDate'
                }
            ]
        })
        await fixture.whenStable()

        expect(tableComponent.columnNames()).toEqual(['elementName', 'symbol', 'jsDate', 'jsDateFromProp'])
        expect(tableComponent.dataSource().data[3].mappedValues['jsDate']).toBe(undefined)
        expect(tableComponent.dataSource().data[3].mappedValues['jsDateFromProp']).toBe('Sat Apr 01 2023')
    })

    it('should map function js date column property', async () => {
        fixture.componentInstance.columns.update((cols) => {
            return [
                ...cols,
                {
                    name: 'jsDate',
                    label: 'jsDate',
                    type: ColumnType.Date,
                    dateFormatter: getJsDateFormatter() as (value: unknown) => string,
                    valueRetrieval: (record: PeriodicElement) =>
                        new Date(
                            record.jsDate.getFullYear(),
                            record.jsDate.getMonth() + 4,
                            record.jsDate.getDate(),
                            record.jsDate.getHours(),
                            record.jsDate.getMinutes(),
                            record.jsDate.getSeconds()
                        )
                }
            ]
        })
        await fixture.whenStable()

        expect(tableComponent.columnNames()).toEqual(['elementName', 'symbol', 'jsDate'])
        expect(tableComponent.dataSource().data[3].mappedValues['jsDate']).toBe('Tue Aug 01 2023')
    })
})

describe('TableComponent with custom translation keys', () => {
    let fixture: ComponentFixture<TestTableComponent>

    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [TestTableComponent],
            providers: [
                provideTranslateService({}),
                providePpwcodeCommonComponents({
                    translationKeys: {
                        table: {
                            collapseRow: 'ppwcode.common-components.table.collapse-row',
                            expandRow: 'ppwcode.common-components.table.expand-row'
                        }
                    }
                })
            ]
        })

        fixture = TestBed.createComponent(TestTableComponent)
        fixture.componentInstance.data.set([...MOCK_ELEMENT_DATA])
        fixture.componentInstance.expandable.set(true)
        fixture.detectChanges()
    })

    it('should use the provided expand row translation key', async () => {
        await fixture.whenStable()

        const expandButton = fixture.nativeElement.querySelector('.ppw-table-expand-toggle-button')

        expect(expandButton.getAttribute('aria-label')).toBe('ppwcode.common-components.table.expand-row')
    })
})
