package depot.stock {
//      ^ definition.module
    public interface ICounted {
//                   ^ definition.interface
        function total():int;
//               ^ definition.method
    }

    public class Shelf extends Fixture implements ICounted {
//               ^ definition.class
//                             ^ reference.class
//                                                ^ reference.implementation
        public static const SLOTS:int = 12;
//                          ^ definition.constant
        private var label:String;
//                  ^ definition.field

        public function Shelf() {
//                      ^ definition.constructor
        }

        public function total():int {
//                      ^ definition.method
            return count(new Crate());
//                 ^ reference.call
//                           ^ reference.class
        }
    }
}

function restock():void {
//       ^ definition.function
    depot.refill();
//        ^ reference.call
}
