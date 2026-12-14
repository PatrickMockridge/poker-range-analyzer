// Populate the sidebar
//
// This is a script, and not included directly in the page, to control the total size of the book.
// The TOC contains an entry for each page, so if each page includes a copy of the TOC,
// the total size of the page becomes O(n**2).
class MDBookSidebarScrollbox extends HTMLElement {
    constructor() {
        super();
    }
    connectedCallback() {
        this.innerHTML = '<ol class="chapter"><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="introduction.html">Introduction</a></span></li><li class="chapter-item expanded "><li class="part-title">Part I — Where you&#39;re losing</li></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="where-youre-losing/overview.html"><strong aria-hidden="true">1.</strong> Where you&#39;re losing</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="where-youre-losing/notebook-lab.html"><strong aria-hidden="true">2.</strong> The notebook lab: from leak to evidence</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="where-youre-losing/overpairs-and-bluff-catching.html"><strong aria-hidden="true">3.</strong> Overpairs and the bluffing problem</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="where-youre-losing/draws-and-semi-bluffs.html"><strong aria-hidden="true">4.</strong> Draws and semi-bluffs you overplay</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="where-youre-losing/wet-boards-and-big-pots.html"><strong aria-hidden="true">5.</strong> Wet boards and the big-pot trap</a></span></li><li class="chapter-item expanded "><li class="part-title">Part II — The mathematics of a decision</li></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="math/overview.html"><strong aria-hidden="true">6.</strong> The mathematics of a decision</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="math/counting-the-sample-space.html"><strong aria-hidden="true">7.</strong> Counting the sample space</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="math/probability-and-price.html"><strong aria-hidden="true">8.</strong> Probability, price, and the odds of improving</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="math/expectation-and-decision-trees.html"><strong aria-hidden="true">9.</strong> Expectation and the decision tree</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="math/bayes-and-beliefs.html"><strong aria-hidden="true">10.</strong> Bayes, likelihood, and the posterior range</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="math/ranges-as-distributions.html"><strong aria-hidden="true">11.</strong> Ranges as distributions</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="math/monte-carlo-and-uncertainty.html"><strong aria-hidden="true">12.</strong> Monte Carlo, variance, and confidence</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="math/side-pots-and-settlement.html"><strong aria-hidden="true">13.</strong> Side pots, split pots, and settlement</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="math/model-risk-and-decision-stability.html"><strong aria-hidden="true">14.</strong> Model risk and decision stability</a></span></li><li class="chapter-item expanded "><li class="part-title">Part III — Using the app</li></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="using-the-app/open-and-load.html"><strong aria-hidden="true">15.</strong> Open the analyzer and load a hand</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="using-the-app/set-up-the-table.html"><strong aria-hidden="true">16.</strong> Set up the table, board, and hole cards</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="using-the-app/build-a-range.html"><strong aria-hidden="true">17.</strong> Build and edit a range</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="using-the-app/record-the-action-line.html"><strong aria-hidden="true">18.</strong> Record and repair the action line</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="using-the-app/read-range-and-composition.html"><strong aria-hidden="true">19.</strong> Read the Range, Composition, and Coverage tabs</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="using-the-app/set-the-profile-and-trust.html"><strong aria-hidden="true">20.</strong> Set the profile and trust</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="using-the-app/run-equity.html"><strong aria-hidden="true">21.</strong> Run equity and read side pots</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="using-the-app/run-ev.html"><strong aria-hidden="true">22.</strong> Run EV and compare candidate actions</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="using-the-app/read-pots.html"><strong aria-hidden="true">23.</strong> Read the pots and finish the hand</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="using-the-app/play-and-review-simulated-hands.html"><strong aria-hidden="true">24.</strong> Play and review a simulated hand</a></span></li><li class="chapter-item expanded "><li class="part-title">Part IV — How the range checker thinks</li></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-3-engine/setup-and-replay.html"><strong aria-hidden="true">25.</strong> Setup, replay, and legal action</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-3-engine/ranges-to-beliefs.html"><strong aria-hidden="true">26.</strong> How ranges become beliefs</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-3-engine/profiles-and-trust.html"><strong aria-hidden="true">27.</strong> Profiles, trust, and the posterior</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-3-engine/composition.html"><strong aria-hidden="true">28.</strong> Composition and bucket diagnostics</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-3-engine/equity-and-side-pots.html"><strong aria-hidden="true">29.</strong> Equity, side pots, and hi/lo settlement</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-3-engine/ev-and-fold-equity.html"><strong aria-hidden="true">30.</strong> EV, fold equity, and required equity</a></span></li><li class="chapter-item expanded "><li class="part-title">Part V — Strategy</li></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-4-strategy/preflop.html"><strong aria-hidden="true">31.</strong> Preflop ranges by position</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-4-strategy/flop.html"><strong aria-hidden="true">32.</strong> Flop texture and continuation betting</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-4-strategy/turn-river.html"><strong aria-hidden="true">33.</strong> Turn and river: polarization and blockers</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-4-strategy/semi-bluffing.html"><strong aria-hidden="true">34.</strong> Semi-bluffing: draws that bet</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-4-strategy/bluffing.html"><strong aria-hidden="true">35.</strong> Bluffing: air, blockers, and fold equity</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-4-strategy/difficult-hands.html"><strong aria-hidden="true">36.</strong> Difficult hands in tight spots</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-4-strategy/strong-opponents-multiway.html"><strong aria-hidden="true">37.</strong> Strong, adaptable opponents and multiway pots</a></span></li><li class="chapter-item expanded "><li class="part-title">Part VI — The games: what changes</li></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-2-games/texas-holdem.html"><strong aria-hidden="true">38.</strong> Texas Hold&#39;em: the conventions the analyzer enforces</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-2-games/omaha-hi-lo.html"><strong aria-hidden="true">39.</strong> Omaha Hi-Lo: the 2+3 rule, the low, and quartering</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-2-games/five-card-draw.html"><strong aria-hidden="true">40.</strong> 5-card draw: predraw, draw, and postdraw</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-2-games/executive-summary.html"><strong aria-hidden="true">41.</strong> Executive summary: the three games compared</a></span></li><li class="chapter-item expanded "><li class="part-title">Part VII — Format strategy</li></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-5-format-strategy/omaha-strategy.html"><strong aria-hidden="true">42.</strong> Omaha Hi-Lo strategy: scoop, quarter, counterfeit</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-5-format-strategy/draw-strategy.html"><strong aria-hidden="true">43.</strong> 5-card draw strategy: pat hands, draws, and the draw round</a></span></li><li class="chapter-item expanded "><li class="part-title">Part VIII — Worked examples</li></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="examples/worked-holdem.html"><strong aria-hidden="true">44.</strong> Worked Hold&#39;em hands</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="examples/worked-omaha.html"><strong aria-hidden="true">45.</strong> Worked Omaha Hi-Lo hands</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="examples/worked-draw.html"><strong aria-hidden="true">46.</strong> Worked 5-card draw hands</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="examples/worked-tough-spots.html"><strong aria-hidden="true">47.</strong> Worked tough spots</a></span></li><li class="chapter-item expanded "><li class="part-title">Part IX — Drills: one decision at a time</li></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="drills/how-to-drill.html"><strong aria-hidden="true">48.</strong> How to use the drills</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="drills/holdem-drills.html"><strong aria-hidden="true">49.</strong> Hold&#39;em drills</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="drills/omaha-drills.html"><strong aria-hidden="true">50.</strong> Omaha Hi-Lo drills</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="drills/draw-drills.html"><strong aria-hidden="true">51.</strong> 5-card draw drills</a></span></li><li class="chapter-item expanded "><li class="part-title">Part X — Progression</li></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-6-tiers/beginner-intermediate.html"><strong aria-hidden="true">52.</strong> The intermediate plateau: habits and a practice plan</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-6-tiers/advanced-pro.html"><strong aria-hidden="true">53.</strong> Advanced to pro: exploitation, assumptions, and model risk</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-6-tiers/one-hand-four-levels.html"><strong aria-hidden="true">54.</strong> One hand at four levels</a></span></li><li class="chapter-item expanded "><li class="part-title">Part XI — Statistical notebooks</li></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="notebooks/index.html"><strong aria-hidden="true">55.</strong> Statistical notebooks: the reference shelf</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="notebooks/01-combinations.html"><strong aria-hidden="true">56.</strong> Combinations and the shape of equity</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="notebooks/02-range-edge.html"><strong aria-hidden="true">57.</strong> Where range edge lives</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="notebooks/03-significance.html"><strong aria-hidden="true">58.</strong> Noise, significance, and power</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="notebooks/04-ev-trees.html"><strong aria-hidden="true">59.</strong> Pot odds and EV trees</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="notebooks/05-range-advantage.html"><strong aria-hidden="true">60.</strong> Range advantage and equity realization</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="notebooks/06-bayes.html"><strong aria-hidden="true">61.</strong> Bayesian range updating</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="notebooks/07-fold-equity.html"><strong aria-hidden="true">62.</strong> Fold equity and sizing</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="notebooks/08-variance.html"><strong aria-hidden="true">63.</strong> Variance, bankroll, and win-rate significance</a></span></li><li class="chapter-item expanded "><li class="part-title">Refresher — the basics</li></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-1-foundations/hand-anatomy.html"><strong aria-hidden="true">64.</strong> Refresher: a poker hand from deal to showdown</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-1-foundations/positions-and-order.html"><strong aria-hidden="true">65.</strong> Refresher: positions, blinds, and betting order</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-1-foundations/equity-pot-odds-ev.html"><strong aria-hidden="true">66.</strong> Refresher: equity, pot odds, and expected value</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="part-1-foundations/ranges-and-buckets.html"><strong aria-hidden="true">67.</strong> Refresher: ranges, sizing, and the four buckets</a></span></li><li class="chapter-item expanded "><li class="part-title">Reference</li></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="reference/range-notation.html"><strong aria-hidden="true">68.</strong> Range notation reference</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="reference/formula-sheet.html"><strong aria-hidden="true">69.</strong> Formula sheet</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="reference/glossary.html"><strong aria-hidden="true">70.</strong> Glossary</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="reference/assumptions-and-limits.html"><strong aria-hidden="true">71.</strong> Assumptions and limits</a></span></li><li class="chapter-item expanded "><span class="chapter-link-wrapper"><a href="reference/study-plan.html"><strong aria-hidden="true">72.</strong> 30-day study plan</a></span></li></ol>';
        // Set the current, active page, and reveal it if it's hidden
        let current_page = document.location.href.toString().split('#')[0].split('?')[0];
        if (current_page.endsWith('/')) {
            current_page += 'index.html';
        }
        const links = Array.prototype.slice.call(this.querySelectorAll('a'));
        const l = links.length;
        for (let i = 0; i < l; ++i) {
            const link = links[i];
            const href = link.getAttribute('href');
            if (href && !href.startsWith('#') && !/^(?:[a-z+]+:)?\/\//.test(href)) {
                link.href = path_to_root + href;
            }
            // The 'index' page is supposed to alias the first chapter in the book.
            // Check both with and without the '.html' suffix to be robust against pretty URLs
            if (link.href.replace(/\.html$/, '') === current_page.replace(/\.html$/, '')
                || i === 0
                && path_to_root === ''
                && current_page.endsWith('/index.html')) {
                link.classList.add('active');
                let parent = link.parentElement;
                while (parent) {
                    if (parent.tagName === 'LI' && parent.classList.contains('chapter-item')) {
                        parent.classList.add('expanded');
                    }
                    parent = parent.parentElement;
                }
            }
        }
        // Track and set sidebar scroll position
        this.addEventListener('click', e => {
            if (e.target.tagName === 'A') {
                const clientRect = e.target.getBoundingClientRect();
                const sidebarRect = this.getBoundingClientRect();
                sessionStorage.setItem('sidebar-scroll-offset', clientRect.top - sidebarRect.top);
            }
        }, { passive: true });
        const sidebarScrollOffset = sessionStorage.getItem('sidebar-scroll-offset');
        sessionStorage.removeItem('sidebar-scroll-offset');
        if (sidebarScrollOffset !== null) {
            // preserve sidebar scroll position when navigating via links within sidebar
            const activeSection = this.querySelector('.active');
            if (activeSection) {
                const clientRect = activeSection.getBoundingClientRect();
                const sidebarRect = this.getBoundingClientRect();
                const currentOffset = clientRect.top - sidebarRect.top;
                this.scrollTop += currentOffset - parseFloat(sidebarScrollOffset);
            }
        } else {
            // scroll sidebar to current active section when navigating via
            // 'next/previous chapter' buttons
            const activeSection = document.querySelector('#mdbook-sidebar .active');
            if (activeSection) {
                activeSection.scrollIntoView({ block: 'center' });
            }
        }
        // Toggle buttons
        const sidebarAnchorToggles = document.querySelectorAll('.chapter-fold-toggle');
        function toggleSection(ev) {
            ev.currentTarget.parentElement.parentElement.classList.toggle('expanded');
        }
        Array.from(sidebarAnchorToggles).forEach(el => {
            el.addEventListener('click', toggleSection);
        });
    }
}
window.customElements.define('mdbook-sidebar-scrollbox', MDBookSidebarScrollbox);


// ---------------------------------------------------------------------------
// Support for dynamically adding headers to the sidebar.

(function() {
    // This is used to detect which direction the page has scrolled since the
    // last scroll event.
    let lastKnownScrollPosition = 0;
    // This is the threshold in px from the top of the screen where it will
    // consider a header the "current" header when scrolling down.
    const defaultDownThreshold = 150;
    // Same as defaultDownThreshold, except when scrolling up.
    const defaultUpThreshold = 300;
    // The threshold is a virtual horizontal line on the screen where it
    // considers the "current" header to be above the line. The threshold is
    // modified dynamically to handle headers that are near the bottom of the
    // screen, and to slightly offset the behavior when scrolling up vs down.
    let threshold = defaultDownThreshold;
    // This is used to disable updates while scrolling. This is needed when
    // clicking the header in the sidebar, which triggers a scroll event. It
    // is somewhat finicky to detect when the scroll has finished, so this
    // uses a relatively dumb system of disabling scroll updates for a short
    // time after the click.
    let disableScroll = false;
    // Array of header elements on the page.
    let headers;
    // Array of li elements that are initially collapsed headers in the sidebar.
    // I'm not sure why eslint seems to have a false positive here.
    // eslint-disable-next-line prefer-const
    let headerToggles = [];
    // This is a debugging tool for the threshold which you can enable in the console.
    let thresholdDebug = false;

    // Updates the threshold based on the scroll position.
    function updateThreshold() {
        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        const windowHeight = window.innerHeight;
        const documentHeight = document.documentElement.scrollHeight;

        // The number of pixels below the viewport, at most documentHeight.
        // This is used to push the threshold down to the bottom of the page
        // as the user scrolls towards the bottom.
        const pixelsBelow = Math.max(0, documentHeight - (scrollTop + windowHeight));
        // The number of pixels above the viewport, at least defaultDownThreshold.
        // Similar to pixelsBelow, this is used to push the threshold back towards
        // the top when reaching the top of the page.
        const pixelsAbove = Math.max(0, defaultDownThreshold - scrollTop);
        // How much the threshold should be offset once it gets close to the
        // bottom of the page.
        const bottomAdd = Math.max(0, windowHeight - pixelsBelow - defaultDownThreshold);
        let adjustedBottomAdd = bottomAdd;

        // Adjusts bottomAdd for a small document. The calculation above
        // assumes the document is at least twice the windowheight in size. If
        // it is less than that, then bottomAdd needs to be shrunk
        // proportional to the difference in size.
        if (documentHeight < windowHeight * 2) {
            const maxPixelsBelow = documentHeight - windowHeight;
            const t = 1 - pixelsBelow / Math.max(1, maxPixelsBelow);
            const clamp = Math.max(0, Math.min(1, t));
            adjustedBottomAdd *= clamp;
        }

        let scrollingDown = true;
        if (scrollTop < lastKnownScrollPosition) {
            scrollingDown = false;
        }

        if (scrollingDown) {
            // When scrolling down, move the threshold up towards the default
            // downwards threshold position. If near the bottom of the page,
            // adjustedBottomAdd will offset the threshold towards the bottom
            // of the page.
            const amountScrolledDown = scrollTop - lastKnownScrollPosition;
            const adjustedDefault = defaultDownThreshold + adjustedBottomAdd;
            threshold = Math.max(adjustedDefault, threshold - amountScrolledDown);
        } else {
            // When scrolling up, move the threshold down towards the default
            // upwards threshold position. If near the bottom of the page,
            // quickly transition the threshold back up where it normally
            // belongs.
            const amountScrolledUp = lastKnownScrollPosition - scrollTop;
            const adjustedDefault = defaultUpThreshold - pixelsAbove
                + Math.max(0, adjustedBottomAdd - defaultDownThreshold);
            threshold = Math.min(adjustedDefault, threshold + amountScrolledUp);
        }

        if (documentHeight <= windowHeight) {
            threshold = 0;
        }

        if (thresholdDebug) {
            const id = 'mdbook-threshold-debug-data';
            let data = document.getElementById(id);
            if (data === null) {
                data = document.createElement('div');
                data.id = id;
                data.style.cssText = `
                    position: fixed;
                    top: 50px;
                    right: 10px;
                    background-color: 0xeeeeee;
                    z-index: 9999;
                    pointer-events: none;
                `;
                document.body.appendChild(data);
            }
            data.innerHTML = `
                <table>
                  <tr><td>documentHeight</td><td>${documentHeight.toFixed(1)}</td></tr>
                  <tr><td>windowHeight</td><td>${windowHeight.toFixed(1)}</td></tr>
                  <tr><td>scrollTop</td><td>${scrollTop.toFixed(1)}</td></tr>
                  <tr><td>pixelsAbove</td><td>${pixelsAbove.toFixed(1)}</td></tr>
                  <tr><td>pixelsBelow</td><td>${pixelsBelow.toFixed(1)}</td></tr>
                  <tr><td>bottomAdd</td><td>${bottomAdd.toFixed(1)}</td></tr>
                  <tr><td>adjustedBottomAdd</td><td>${adjustedBottomAdd.toFixed(1)}</td></tr>
                  <tr><td>scrollingDown</td><td>${scrollingDown}</td></tr>
                  <tr><td>threshold</td><td>${threshold.toFixed(1)}</td></tr>
                </table>
            `;
            drawDebugLine();
        }

        lastKnownScrollPosition = scrollTop;
    }

    function drawDebugLine() {
        if (!document.body) {
            return;
        }
        const id = 'mdbook-threshold-debug-line';
        const existingLine = document.getElementById(id);
        if (existingLine) {
            existingLine.remove();
        }
        const line = document.createElement('div');
        line.id = id;
        line.style.cssText = `
            position: fixed;
            top: ${threshold}px;
            left: 0;
            width: 100vw;
            height: 2px;
            background-color: red;
            z-index: 9999;
            pointer-events: none;
        `;
        document.body.appendChild(line);
    }

    function mdbookEnableThresholdDebug() {
        thresholdDebug = true;
        updateThreshold();
        drawDebugLine();
    }

    window.mdbookEnableThresholdDebug = mdbookEnableThresholdDebug;

    // Updates which headers in the sidebar should be expanded. If the current
    // header is inside a collapsed group, then it, and all its parents should
    // be expanded.
    function updateHeaderExpanded(currentA) {
        // Add expanded to all header-item li ancestors.
        let current = currentA.parentElement;
        while (current) {
            if (current.tagName === 'LI' && current.classList.contains('header-item')) {
                current.classList.add('expanded');
            }
            current = current.parentElement;
        }
    }

    // Updates which header is marked as the "current" header in the sidebar.
    // This is done with a virtual Y threshold, where headers at or below
    // that line will be considered the current one.
    function updateCurrentHeader() {
        if (!headers || !headers.length) {
            return;
        }

        // Reset the classes, which will be rebuilt below.
        const els = document.getElementsByClassName('current-header');
        for (const el of els) {
            el.classList.remove('current-header');
        }
        for (const toggle of headerToggles) {
            toggle.classList.remove('expanded');
        }

        // Find the last header that is above the threshold.
        let lastHeader = null;
        for (const header of headers) {
            const rect = header.getBoundingClientRect();
            if (rect.top <= threshold) {
                lastHeader = header;
            } else {
                break;
            }
        }
        if (lastHeader === null) {
            lastHeader = headers[0];
            const rect = lastHeader.getBoundingClientRect();
            const windowHeight = window.innerHeight;
            if (rect.top >= windowHeight) {
                return;
            }
        }

        // Get the anchor in the summary.
        const href = '#' + lastHeader.id;
        const a = [...document.querySelectorAll('.header-in-summary')]
            .find(element => element.getAttribute('href') === href);
        if (!a) {
            return;
        }

        a.classList.add('current-header');

        updateHeaderExpanded(a);
    }

    // Updates which header is "current" based on the threshold line.
    function reloadCurrentHeader() {
        if (disableScroll) {
            return;
        }
        updateThreshold();
        updateCurrentHeader();
    }


    // When clicking on a header in the sidebar, this adjusts the threshold so
    // that it is located next to the header. This is so that header becomes
    // "current".
    function headerThresholdClick(event) {
        // See disableScroll description why this is done.
        disableScroll = true;
        setTimeout(() => {
            disableScroll = false;
        }, 100);
        // requestAnimationFrame is used to delay the update of the "current"
        // header until after the scroll is done, and the header is in the new
        // position.
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                // Closest is needed because if it has child elements like <code>.
                const a = event.target.closest('a');
                const href = a.getAttribute('href');
                const targetId = href.substring(1);
                const targetElement = document.getElementById(targetId);
                if (targetElement) {
                    threshold = targetElement.getBoundingClientRect().bottom;
                    updateCurrentHeader();
                }
            });
        });
    }

    // Takes the nodes from the given head and copies them over to the
    // destination, along with some filtering.
    function filterHeader(source, dest) {
        const clone = source.cloneNode(true);
        clone.querySelectorAll('mark').forEach(mark => {
            mark.replaceWith(...mark.childNodes);
        });
        dest.append(...clone.childNodes);
    }

    // Scans page for headers and adds them to the sidebar.
    document.addEventListener('DOMContentLoaded', function() {
        const activeSection = document.querySelector('#mdbook-sidebar .active');
        if (activeSection === null) {
            return;
        }

        const main = document.getElementsByTagName('main')[0];
        headers = Array.from(main.querySelectorAll('h2, h3, h4, h5, h6'))
            .filter(h => h.id !== '' && h.children.length && h.children[0].tagName === 'A');

        if (headers.length === 0) {
            return;
        }

        // Build a tree of headers in the sidebar.

        const stack = [];

        const firstLevel = parseInt(headers[0].tagName.charAt(1));
        for (let i = 1; i < firstLevel; i++) {
            const ol = document.createElement('ol');
            ol.classList.add('section');
            if (stack.length > 0) {
                stack[stack.length - 1].ol.appendChild(ol);
            }
            stack.push({level: i + 1, ol: ol});
        }

        // The level where it will start folding deeply nested headers.
        const foldLevel = 3;

        for (let i = 0; i < headers.length; i++) {
            const header = headers[i];
            const level = parseInt(header.tagName.charAt(1));

            const currentLevel = stack[stack.length - 1].level;
            if (level > currentLevel) {
                // Begin nesting to this level.
                for (let nextLevel = currentLevel + 1; nextLevel <= level; nextLevel++) {
                    const ol = document.createElement('ol');
                    ol.classList.add('section');
                    const last = stack[stack.length - 1];
                    const lastChild = last.ol.lastChild;
                    // Handle the case where jumping more than one nesting
                    // level, which doesn't have a list item to place this new
                    // list inside of.
                    if (lastChild) {
                        lastChild.appendChild(ol);
                    } else {
                        last.ol.appendChild(ol);
                    }
                    stack.push({level: nextLevel, ol: ol});
                }
            } else if (level < currentLevel) {
                while (stack.length > 1 && stack[stack.length - 1].level > level) {
                    stack.pop();
                }
            }

            const li = document.createElement('li');
            li.classList.add('header-item');
            li.classList.add('expanded');
            if (level < foldLevel) {
                li.classList.add('expanded');
            }
            const span = document.createElement('span');
            span.classList.add('chapter-link-wrapper');
            const a = document.createElement('a');
            span.appendChild(a);
            a.href = '#' + header.id;
            a.classList.add('header-in-summary');
            filterHeader(header.children[0], a);
            a.addEventListener('click', headerThresholdClick);
            const nextHeader = headers[i + 1];
            if (nextHeader !== undefined) {
                const nextLevel = parseInt(nextHeader.tagName.charAt(1));
                if (nextLevel > level && level >= foldLevel) {
                    const toggle = document.createElement('a');
                    toggle.classList.add('chapter-fold-toggle');
                    toggle.classList.add('header-toggle');
                    toggle.addEventListener('click', () => {
                        li.classList.toggle('expanded');
                    });
                    const toggleDiv = document.createElement('div');
                    toggleDiv.textContent = '❱';
                    toggle.appendChild(toggleDiv);
                    span.appendChild(toggle);
                    headerToggles.push(li);
                }
            }
            li.appendChild(span);

            const currentParent = stack[stack.length - 1];
            currentParent.ol.appendChild(li);
        }

        const onThisPage = document.createElement('div');
        onThisPage.classList.add('on-this-page');
        onThisPage.append(stack[0].ol);
        const activeItemSpan = activeSection.parentElement;
        activeItemSpan.after(onThisPage);
    });

    document.addEventListener('DOMContentLoaded', reloadCurrentHeader);
    document.addEventListener('scroll', reloadCurrentHeader, { passive: true });
})();

