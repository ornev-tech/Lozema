/* <div id="Delivery"></div> */
import { RadioButtonEditor, registerEnum } from '@serenity-is/corelib';

/* An enum of the server arrives like this by itself. */
enum Delivery { Home = 1, Branch = 2 }
registerEnum(Delivery, 'Shop.Delivery');

const delivery = new RadioButtonEditor({ element: '#Delivery', enumType: Delivery });
delivery.value = String(Delivery.Home);
