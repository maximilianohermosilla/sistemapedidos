import { formatMoney } from "../utils/FormatMoneyUtil";
import { FaMinus, FaPlus } from "react-icons/fa6";

export default function ProductInfoToppingItemQuantity({
    item,
    setSelectedOption,
    productNumber,
    quantity = 0,
    totalSelected = 0,
    maxQty = 0
}: any) {
    const canIncrease = maxQty <= 0 || totalSelected < maxQty;
    const canDecrease = quantity > 0;

    const handleIncrease = () => {
        if (!canIncrease) return;
        setSelectedOption({
            ...item,
            productNumber,
            quantity: quantity + 1,
            isQuantity: true
        });
    };

    const handleDecrease = () => {
        if (!canDecrease) return;
        setSelectedOption({
            ...item,
            productNumber,
            quantity: quantity - 1,
            isQuantity: true
        });
    };

    return (
        <div className="flex justify-between items-center mb-2 p-2 gap-2">
            {item &&
                <>
                    <div className="flex flex-col">
                        <span className="font-semibold text-sm">{item?.name}</span>
                        <span className="text-green-700 font-semibold text-xs">{formatMoney(item?.price || 0)}</span>
                    </div>
                    <div className="flex justify-between items-center w-20 shrink-0">
                        <button
                            type="button"
                            className="button__add__outlined rounded-full hover:cursor-pointer hover:opacity-90 hover:shadow-lg shadow-gray-500/40 disabled:opacity-40 disabled:cursor-not-allowed"
                            onClick={handleDecrease}
                            disabled={!canDecrease}>
                            <FaMinus />
                        </button>
                        <span className="font-semibold text-gray-500 mx-1 text-sm">{quantity}</span>
                        <button
                            type="button"
                            className="button__add__outlined rounded-full hover:cursor-pointer hover:opacity-90 hover:shadow-lg shadow-gray-500/40 disabled:opacity-40 disabled:cursor-not-allowed"
                            onClick={handleIncrease}
                            disabled={!canIncrease}>
                            <FaPlus />
                        </button>
                    </div>
                </>
            }
        </div>
    );
}
