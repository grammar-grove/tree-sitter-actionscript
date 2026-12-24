// A queue of pending orders
// <- comment
public class OrderQueue extends Object {
// <- keyword
//           ^ type
//                      ^ keyword
    private var pending:Array = [];
//  ^ keyword
//          ^ keyword
//              ^ variable
//                      ^ type

    public function drain(limit:int):void {
//         ^ keyword
//                  ^ function
//                              ^ type
        for each (var order:Object in pending) {
//      ^ keyword
//          ^ keyword
            this.ship(order, "express", 3, true);
//          ^ variable.builtin
//               ^ function.method
//                           ^ string
//                                      ^ number
//                                         ^ boolean
        }
    }
}
