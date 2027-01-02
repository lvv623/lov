/** Nur im Entwicklungsmodus oder mit ?e2e geladen: Einblick für die Browsertests, ohne Einfluss auf den Server. */
import { scene } from './game/scene';
import { dropConnection, state } from './net';
import { voice } from './voice';
(window as unknown as Record<string, unknown>).__av = { scene, state, voice, dropConnection };
