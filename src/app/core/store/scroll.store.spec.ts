import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ScrollStore } from './scroll.store';

describe('landing fragment navigation', () => {
  it('maps all legacy redirect anchors to the existing section indices', () => {
    const store = TestBed.inject(ScrollStore);
    for (const [anchor, index] of [['identity', 2], ['footballs', 3], ['handball-balls', 6], ['dna', 1], ['contact', 7]] as const) {
      store.requestScrollToFragment(anchor);
      expect(store.pendingScrollTarget()).toBe(index);
      store.clearPendingScrollTarget();
    }
    store.requestScrollToFragment('unknown');
    expect(store.pendingScrollTarget()).toBeNull();
    store.requestScrollToFragment(null);
    expect(store.pendingScrollTarget()).toBeNull();
  });
});
