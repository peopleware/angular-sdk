import type { MockedObject } from 'vitest'
import { Location } from '@angular/common'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { WINDOW } from '@ppwcode/ng-common'
import { NavigationService } from './navigation.service'

describe('NavigationService', () => {
    let service: NavigationService
    let mockRouter: MockedObject<Router>
    let mockWindow: MockedObject<Window>
    let mockLocation: MockedObject<Location>
    let openedWindow: Window
    let link: HTMLAnchorElement
    let click: ReturnType<typeof vi.fn>
    let createElement: ReturnType<typeof vi.fn>
    let close: ReturnType<typeof vi.fn>

    beforeEach(() => {
        mockRouter = {
            navigateByUrl: vi.fn().mockResolvedValue(true)
        } as unknown as MockedObject<Router>
        mockWindow = {
            open: vi.fn(),
            document: { baseURI: 'https://example.test/sdk/current?old=value' }
        } as unknown as MockedObject<Window>
        mockLocation = {
            prepareExternalUrl: vi.fn((url: string) => `/sdk${url}`)
        } as unknown as MockedObject<Location>
        click = vi.fn()
        link = { click } as unknown as HTMLAnchorElement
        createElement = vi.fn().mockReturnValue(link)
        close = vi.fn()
        openedWindow = { opener: mockWindow, document: { createElement }, close } as unknown as Window
        mockWindow.open.mockReturnValue(openedWindow)

        TestBed.configureTestingModule({
            providers: [
                NavigationService,
                { provide: Router, useValue: mockRouter },
                { provide: Location, useValue: mockLocation },
                { provide: WINDOW, useValue: mockWindow }
            ]
        })
        service = TestBed.inject(NavigationService)
    })

    describe('openUrl', () => {
        it.each([false, true])('should preserve same-tab routing with replaceUrl=%s', async (replaceUrl) => {
            await expect(service.openUrl('/test-route', false, replaceUrl)).resolves.toBeNull()

            expect(mockRouter.navigateByUrl).toHaveBeenCalledExactlyOnceWith('/test-route', { replaceUrl })
            expect(mockLocation.prepareExternalUrl).not.toHaveBeenCalled()
            expect(mockWindow.open).not.toHaveBeenCalled()
        })

        it('should preserve same-tab defaults and router rejection', async () => {
            const error = new Error('Routing failed')
            mockRouter.navigateByUrl.mockRejectedValue(error)

            await expect(service.openUrl('/test-route')).rejects.toBe(error)

            expect(mockRouter.navigateByUrl).toHaveBeenCalledExactlyOnceWith('/test-route', { replaceUrl: false })
        })

        it('should prepare new-tab URLs and return the opened handle', async () => {
            const result: Promise<Window | null> = service.openUrl('/example-route', true)

            expect(mockLocation.prepareExternalUrl).toHaveBeenCalledExactlyOnceWith('/example-route')
            expect(mockWindow.open).toHaveBeenCalledExactlyOnceWith('about:blank', '_blank')
            expect(link.href).toBe('https://example.test/sdk/example-route')
            expect(click).toHaveBeenCalledExactlyOnceWith()
            expect(mockRouter.navigateByUrl).not.toHaveBeenCalled()
            await expect(result).resolves.toBe(openedWindow)
        })

        it('should propagate blocked-tab rejection', async () => {
            mockWindow.open.mockReturnValue(null)

            await expect(service.openUrl('/example-route', true)).rejects.toThrow(
                'Failed to open the URL in a new tab.'
            )
            expect(click).not.toHaveBeenCalled()
            expect(createElement).not.toHaveBeenCalled()
        })
    })

    describe('openExternalUrlInNewTab', () => {
        it('should synchronously open, isolate, verify and then navigate in order', async () => {
            const events: Array<string> = []
            let opener: Window | null = mockWindow
            mockWindow.open.mockImplementation(() => {
                events.push('open')
                return openedWindow
            })
            Object.defineProperty(openedWindow, 'opener', {
                set: (value: Window | null) => {
                    events.push('isolate')
                    opener = value
                },
                get: () => {
                    events.push('verify')
                    return opener
                }
            })
            createElement.mockImplementation(() => {
                events.push('create link')
                return link
            })
            click.mockImplementation(() => {
                events.push('navigate')
                expect(link.rel).toBe('noreferrer')
                expect(link.target).toBe('_self')
                expect(link.href).toBe('https://example.test/destination')
            })

            const result: Promise<Window | null> = service.openExternalUrlInNewTab('https://example.test/destination')

            expect(events).toEqual(['open', 'isolate', 'verify', 'create link', 'navigate'])
            expect(opener).toBeNull()
            expect(mockWindow.open).toHaveBeenCalledExactlyOnceWith('about:blank', '_blank')
            expect(createElement).toHaveBeenCalledExactlyOnceWith('a')
            expect(click).toHaveBeenCalledExactlyOnceWith()
            expect(close).not.toHaveBeenCalled()
            await expect(result).resolves.toBe(openedWindow)
        })

        it.each([
            ['details?query=hello%20world#section', 'https://example.test/sdk/details?query=hello%20world#section'],
            ['/root;mode=edit?query=value#section', 'https://example.test/root;mode=edit?query=value#section'],
            ['//other.example.test/path', 'https://other.example.test/path'],
            ['?query=new', 'https://example.test/sdk/current?query=new'],
            ['#section', 'https://example.test/sdk/current?old=value#section'],
            ['https://other.example.test/path', 'https://other.example.test/path'],
            ['mailto:team@example.test', 'mailto:team@example.test']
        ])('should resolve %s against the source document base', async (url, destination) => {
            await expect(service.openExternalUrlInNewTab(url)).resolves.toBe(openedWindow)

            expect(link.href).toBe(destination)
            expect(link.rel).toBe('noreferrer')
            expect(link.target).toBe('_self')
            expect(click).toHaveBeenCalledExactlyOnceWith()
        })

        it('should isolate an empty destination and leave the tab blank without creating a link', async () => {
            await expect(service.openExternalUrlInNewTab('')).resolves.toBe(openedWindow)

            expect(mockWindow.open).toHaveBeenCalledExactlyOnceWith('about:blank', '_blank')
            expect(openedWindow.opener).toBeNull()
            expect(createElement).not.toHaveBeenCalled()
            expect(click).not.toHaveBeenCalled()
            expect(close).not.toHaveBeenCalled()
        })

        it('should close without navigating if creating the link fails', async () => {
            const error = new Error('Link creation failed')
            createElement.mockImplementation(() => {
                throw error
            })
            close.mockImplementation(() => {
                throw new Error('Cleanup failed')
            })

            await expect(service.openExternalUrlInNewTab('/route')).rejects.toBe(error)
            expect(click).not.toHaveBeenCalled()
            expect(close).toHaveBeenCalledExactlyOnceWith()
        })

        it.each(['rel', 'target', 'href'])(
            'should close without navigating if setting link %s fails',
            async (property) => {
                const error = new Error('Link setup failed')
                Object.defineProperty(link, property, {
                    set: () => {
                        throw error
                    }
                })

                await expect(service.openExternalUrlInNewTab('/route')).rejects.toBe(error)
                expect(click).not.toHaveBeenCalled()
                expect(close).toHaveBeenCalledExactlyOnceWith()
            }
        )

        it('should reject when opening is blocked without navigating', async () => {
            mockWindow.open.mockReturnValue(null)

            await expect(service.openExternalUrlInNewTab('/route')).rejects.toThrow(
                'Failed to open the URL in a new tab.'
            )
            expect(click).not.toHaveBeenCalled()
            expect(createElement).not.toHaveBeenCalled()
            expect(close).not.toHaveBeenCalled()
        })

        it('should preserve an error thrown by window.open', async () => {
            const error = new Error('Opening failed')
            mockWindow.open.mockImplementation(() => {
                throw error
            })

            await expect(service.openExternalUrlInNewTab('/route')).rejects.toBe(error)
            expect(click).not.toHaveBeenCalled()
            expect(createElement).not.toHaveBeenCalled()
            expect(close).not.toHaveBeenCalled()
        })

        it.each(['set', 'get'] as const)(
            'should close and reject if opener %s throws without navigating',
            async (access) => {
                const error = new Error('Isolation failed')
                Object.defineProperty(openedWindow, 'opener', {
                    set: () => {
                        if (access === 'set') throw error
                    },
                    get: () => {
                        throw error
                    }
                })
                close.mockImplementation(() => {
                    throw new Error('Cleanup failed')
                })

                await expect(service.openExternalUrlInNewTab('/route')).rejects.toBe(error)
                expect(click).not.toHaveBeenCalled()
                expect(createElement).not.toHaveBeenCalled()
                expect(close).toHaveBeenCalledExactlyOnceWith()
            }
        )

        it.each([{}, undefined])('should close and reject if opener remains %s without navigating', async (opener) => {
            Object.defineProperty(openedWindow, 'opener', { set: () => {}, get: () => opener })

            await expect(service.openExternalUrlInNewTab('/route')).rejects.toThrow(
                'Failed to isolate the new tab from its opener.'
            )
            expect(click).not.toHaveBeenCalled()
            expect(createElement).not.toHaveBeenCalled()
            expect(close).toHaveBeenCalledExactlyOnceWith()
        })

        it('should close without navigating if URL resolution fails', async () => {
            await expect(service.openExternalUrlInNewTab('https://[')).rejects.toBeInstanceOf(TypeError)

            expect(click).not.toHaveBeenCalled()
            expect(createElement).not.toHaveBeenCalled()
            expect(close).toHaveBeenCalledExactlyOnceWith()
        })

        it('should preserve a navigation error even if cleanup fails', async () => {
            const error = new Error('Navigation failed')
            click.mockImplementation(() => {
                throw error
            })
            close.mockImplementation(() => {
                throw new Error('Cleanup failed')
            })

            await expect(service.openExternalUrlInNewTab('/route')).rejects.toBe(error)
            expect(openedWindow.opener).toBeNull()
            expect(close).toHaveBeenCalledExactlyOnceWith()
        })
    })
})
