export interface SceneListDef<S> {
  playScene: S;
  scenes?: S[];
}

/** Pure scene ordering: [Preload, Title, play, ...extras, GameOver]. */
export function sceneList<S>(def: SceneListDef<S>, builtins: { preload: S; title: S; gameOver: S }): S[] {
  return [builtins.preload, builtins.title, def.playScene, ...(def.scenes ?? []), builtins.gameOver];
}

/** Scene the preloader hands over to: the title, or the play scene for games that open on a live field (skipTitle). */
export function sceneAfterPreload(def: { skipTitle?: boolean }, playKey: string): string {
  return def.skipTitle ? playKey : 'GKTitle';
}
