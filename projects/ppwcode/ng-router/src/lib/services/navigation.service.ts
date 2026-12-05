import { inject, Injectable } from '@angular/core'
import { Router } from '@angular/router'
import { Location } from '@angular/common'
import { WINDOW } from '@ppwcode/ng-common'

@Injectable({
    providedIn: 'root'
})
export class NavigationService {
    #window: Window = inject(WINDOW)
    #router: Router = inject(Router)
    #location: Location = inject(Location)

    public async openUrl(url: string, inNewTab = false, replaceUrl = false): Promise<Window | null> {
        if (inNewTab) {
            return this.openExternalUrlInNewTab(this.#location.prepareExternalUrl(url))
        } else {
            await this.#router.navigateByUrl(url, { replaceUrl })
            return null
        }
    }

    public openExternalUrlInNewTab(url: string): Promise<Window | null> {
        return new Promise((resolve, reject) => {
            // Open a fresh blank tab synchronously, then clear and verify its opener before
            // navigating so the destination cannot access the source window. Passing the
            // noopener or noreferrer feature to window.open returns null even on success,
            // preventing blocked-tab detection. Tab creation does not prove successful loading.
            const openedWindow = this.#window.open('about:blank', '_blank')
            if (!openedWindow) {
                reject(new Error('Failed to open the URL in a new tab.'))
                return
            }

            try {
                openedWindow.opener = null
                if (openedWindow.opener !== null) {
                    throw new Error('Failed to isolate the new tab from its opener.')
                }

                if (url) {
                    // Resolve against the source document, preserving relative URLs and its base href.
                    const destination = new URL(url, this.#window.document.baseURI).href
                    const link = openedWindow.document.createElement('a')
                    link.rel = 'noreferrer'
                    link.target = '_self'
                    link.href = destination
                    // The blank tab's link suppresses the Referer header for this navigation.
                    // Link activation uses browser history semantics, not location.replace semantics.
                    link.click()
                }
                resolve(openedWindow)
            } catch (error) {
                try {
                    openedWindow.close()
                } catch {
                    // Cleanup must not mask the original isolation or navigation error.
                }
                reject(error)
            }
        })
    }
}
