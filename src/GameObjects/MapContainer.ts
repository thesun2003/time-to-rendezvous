import Phaser from "phaser";
import MapRoute from "@app/GameObjects/MapRoute";
import { prototypeMap } from "@app/maps/prototype";
import { prototypeVisuals } from "@app/maps/prototype/visuals";

export default class MapContainer extends Phaser.GameObjects.Container {
    mapImage!: Phaser.GameObjects.Image;
    routes: Array<MapRoute> = [];

    constructor(scene: Phaser.Scene) {
        super(scene);

        this.loadRoutes();
        this.initGameObjectLogic();
    }

    public loadRoutes() {
        this.routes = prototypeMap.routes.map((route) => new MapRoute(this.scene, route, prototypeVisuals[route.id]));
    }

    public initGameObjectLogic() {
        this.setX(400);
        this.setY(50);

        this.mapImage = new Phaser.GameObjects.Image(this.scene, 550, 350, 'map-us');

        this.render();
    }

    render() {
        this.removeInteractive();
        this.removeAll();

        this.add(this.mapImage);
        this.routes.forEach((route) => {
            this.add(route);
        });

        this.setInteractive();
    }
}
