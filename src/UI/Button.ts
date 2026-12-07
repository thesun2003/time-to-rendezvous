import Phaser from "phaser";
export default class Button extends Phaser.GameObjects.Text {
    constructor(scene: Phaser.Scene, x: number, y: number, label: string, callback: () => void, context?: object) {
        super(scene, x, y, label, {});

        this
            .setOrigin(0.5)
            .setPadding(20)
            .setStyle({ backgroundColor: '#111', fontSize: '36px'})
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', callback, context)
            .on('pointerover', () => this.setStyle({ fill: '#f39c12' }))
            .on('pointerout', () => this.setStyle({ fill: '#FFF' }));
    }

    /** Dims and disables the button when its action is not allowed right now. */
    setEnabled(enabled: boolean): this {
        if (enabled) {
            this.setInteractive({ useHandCursor: true });
        } else {
            this.disableInteractive();
            this.setStyle({ fill: '#FFF' });
        }
        return this.setAlpha(enabled ? 1 : 0.4);
    }
}
