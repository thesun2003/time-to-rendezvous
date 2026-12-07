import Phaser from "phaser";
import GameConfig = Phaser.Types.Core.GameConfig;
import ResourceDeckScene from "./resourceDeckScene";
import MapScene from "@app/mapScene";
import { installDevTools } from "@app/client/devTools";
import { watchSystemTheme } from "@app/client/systemTheme";

watchSystemTheme();

const config: GameConfig = {
    title: 'Time To Rendezvous',
    version: '0.0.1',
    type: Phaser.AUTO,
    width: 1920,
    height: 1080,
    parent: 'content',
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: 1920,
        height: 1080,
    },
    scene: [MapScene, ResourceDeckScene],
    physics: {
        default: "arcade",
        arcade: {
            debug: false
        }
    },
    backgroundColor: "#000033"
};

const game = new Phaser.Game(config);
installDevTools(game);

export default game;
