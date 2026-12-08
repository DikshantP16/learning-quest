# Loading and transition architecture

## Goals

- Keep the page layout recognizable while route data is pending.
- Give each user-triggered operation feedback without blocking unrelated controls.
- Avoid flashing feedback for fast operations, fake percentage progress, and silent failures.
- Keep pending states understandable to assistive technology and respect reduced-motion preferences.

## Route loading surfaces

| Route boundary | Implementation | Notes |
|---|---|---|
| Home route | `src/app/(home)/loading.tsx` → `HomeRouteLoading` | A neutral branded fallback while the home page resolves the session. Once a user is authenticated, `DashboardSkeleton` is scoped to the dashboard data `Suspense` boundary; logged-out visitors never see the dashboard skeleton. |
| Account pages | `src/app/auth/loading.tsx` → `AuthSkeleton` | Shared account-page fallback with the two fields used by the sign-in form. |
| Public progress | `src/app/share/[token]/loading.tsx` → `PublicShareSkeleton` | Uses the dark shared-journey layout. An invalid or expired token still resolves to the existing not-found UI. |
| Admin access | `src/app/admin/layout.tsx` → `AdminAccessLoading` in a `Suspense` boundary | The access lookup runs in the admin layout; its fallback shows a neutral verification state instead of an overview skeleton on every admin route. |
| Admin pages | `src/app/admin/**/loading.tsx` → `AdminRouteLoading` | After access is confirmed, uses overview, table, or user-detail skeletons shaped for the destination page. |

Skeleton content is decorative and hidden from assistive technology. Each loading surface exposes a concise `role="status"` message and `aria-busy="true"` on its loading region. Skeletons do not imply a completion percentage.

## Action feedback

`src/components/loading-feedback.tsx` contains the shared feedback primitives:

- `PendingSubmitButton` reads the nearest form action state through React `useFormStatus`, disables submission immediately, sets `aria-busy`, and updates the accessible button name.
- `PendingLabel` and `DelayedFeedback` support client-side actions and non-form buttons.
- The pending indicator is revealed after 120 ms using CSS, while the button's original label remains visible until the replacement appears. This avoids a blank/glitchy button during the delay without flashing feedback for very brief operations. Disabled/busy semantics begin immediately.
- Button labels reserve the pending label's width before an operation starts, preventing the control from resizing when its pending text appears.

Dashboard actions use separate pending state for track writes, profile updates, theme changes, share-link work, and import-file reads. Track writes are serialized because they submit a complete track payload. Import reads use an operation identifier so a stale file read cannot replace newer state; closing or changing the modal invalidates an in-flight read. Other actions remain available when they are unrelated.

Errors remain visible through the existing contextual error UI. Upload failure retains the retry action. Pending states are not treated as success, and no completion percentage is fabricated.

## Motion and accessibility

- Skeleton shimmer and spinners stop animating under `prefers-reduced-motion: reduce`.
- Skeleton surfaces use the app's lavender/indigo accents. The home transition uses a neutral dark branded surface; dashboard and admin skeletons appear only inside their destination-specific boundaries. Action feedback uses the active light/dark theme tokens.
- Admin shimmer and route-progress animation are reduced to a single near-zero-duration iteration.
- Status copy is announced through live status regions; decorative skeletons and spinners are hidden from the accessibility tree.
- Buttons expose their busy state immediately even while their visual pending label is delayed.

## Scope and known limitations

- Dashboard profile, track, and share reads still complete together before the dashboard is rendered. The unused stats request was removed, but the reads are not independently streamed.
- The public share route still depends on a valid share token to inspect its live state. Loading UI work does not change the existing polling/synchronization behavior.
- AI generation currently builds a prompt locally; there is no remote generation stage or truthful percentage to display.
- Study-session, practice, and rewards routes are not implemented. No loaders or progress stages have been invented for them.
- Loading behavior is not deployed by this change.
