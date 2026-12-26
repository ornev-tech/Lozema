/* <div id="Card"></div> */
import { Widget, type WidgetProps } from '@serenity-is/corelib';

/* A part of your own. What the Tab key reaches has the ring from the style sheet of the bridge, so nothing is written for it. */
class OrderCard extends Widget<object> {
  constructor(props: WidgetProps<object>) {
    super(props);
    this.domNode.tabIndex = 0;
    this.domNode.role = 'group';
    this.domNode.textContent = 'طلب 10760' /* Order 10760 */;
  }
}
new OrderCard({ element: '#Card' }).init();
