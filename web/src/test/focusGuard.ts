const candidates =
  'a[href],button,input,select,textarea,summary,[tabindex],[contenteditable]';

const ancestors = (element: Element): Element[] =>
  element.parentElement
    ? [element.parentElement, ...ancestors(element.parentElement)]
    : [];

const canBeSeen = (element: HTMLElement): boolean => {
  if (
    !element.checkVisibility({
      opacityProperty: true,
      visibilityProperty: true,
    })
  ) {
    return false;
  }
  const styles = [element, ...ancestors(element)]
    .filter((e) => e !== document.body && e !== document.documentElement)
    .map((e) => getComputedStyle(e));
  if (styles.some((s) => /auto|scroll/.test(s.overflowX + s.overflowY))) {
    return true;
  }
  const box = element.getBoundingClientRect();
  if (styles.some((s) => s.position === 'fixed')) {
    return (
      box.right > 0 &&
      box.bottom > 0 &&
      box.left < window.innerWidth &&
      box.top < window.innerHeight
    );
  }
  return (
    box.right + window.scrollX > 0 &&
    box.bottom + window.scrollY > 0 &&
    box.left + window.scrollX < document.documentElement.scrollWidth
  );
};

export const unreachableFocusables = async (): Promise<string[]> => {
  await Promise.allSettled(
    document
      .getAnimations()
      .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
      .map((a) => a.finished),
  );
  return [...document.querySelectorAll<HTMLElement>(candidates)]
    .filter((e) => e.tabIndex >= 0 && !e.matches('[data-base-ui-focus-guard]'))
    .filter((e) => {
      e.focus({ preventScroll: true });
      return document.activeElement === e && !canBeSeen(e);
    })
    .map(
      (e) => `${e.tagName} "${(e.textContent || e.ariaLabel || '').trim()}"`,
    );
};
