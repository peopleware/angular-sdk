import { getPossibleNestedValue } from './abstract-table.component'

describe('getPossibleNestedValue', () => {
    it.each([null, undefined])('returns undefined when the record is %s', (record) => {
        expect(getPossibleNestedValue(record as never, 'name')).toBeUndefined()
    })

    it.each([null, undefined])('returns undefined when an intermediate property is %s', (player) => {
        expect(getPossibleNestedValue({ player } as never, 'player.name')).toBeUndefined()
    })

    it.each([null, undefined, 'Ada'])('returns the top-level value %s', (name) => {
        expect(getPossibleNestedValue({ name } as never, 'name')).toBe(name)
    })

    it.each([null, undefined, 'Ada'])('returns the nested value %s', (name) => {
        expect(getPossibleNestedValue({ player: { name } } as never, 'player.name')).toBe(name)
    })
})
