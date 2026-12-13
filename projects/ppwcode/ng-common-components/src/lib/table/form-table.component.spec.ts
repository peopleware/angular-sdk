import { TestBed } from '@angular/core/testing'
import { FormArray, FormGroup } from '@angular/forms'
import { FormTableComponent } from './form-table.component'
import { PpwTableModule } from './table.module'

describe('FormTableComponent', () => {
    it('should leave the remaining rows intact when removing the same control twice', () => {
        TestBed.configureTestingModule({ imports: [PpwTableModule] })
        const fixture = TestBed.createComponent(FormTableComponent)
        const first = new FormGroup({})
        const second = new FormGroup({})
        const rows = new FormArray([first, second])
        fixture.componentRef.setInput('data', rows)
        fixture.componentRef.setInput('trackBy', (_index: number, row: FormGroup) => row)
        fixture.detectChanges()

        fixture.componentInstance.removeControl(first)
        expect(rows.length).toBe(1)
        expect(rows.at(0)).toBe(second)

        fixture.componentInstance.removeControl(first)
        expect(rows.length).toBe(1)
        expect(rows.at(0)).toBe(second)
    })
})
