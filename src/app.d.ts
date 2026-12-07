import type PrismType from '../public/prism.js';

declare global {

    const Prism: typeof PrismType;

    interface HTMLElement {
        field?: HTMLInputElement | null;
    }
}

export {};
