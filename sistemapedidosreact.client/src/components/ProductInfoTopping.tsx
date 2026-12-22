import "./ProductInfoTopping.css";
import { useEffect, useState } from "react";
import ProductInfoToppingItem from "./ProductInfoToppingItem";
import ProductInfoToppingItemCheckbox from "./ProductInfoToppingItemCheckbox";
import ProductInfoToppingItemQuantity from "./ProductInfoToppingItemQuantity";

export default function ProductInfoToppings({ toppingProp, checked, multipleChecked, productNumber, setSelectedTopping }: any) {
    const [topping, setTopping] = useState<any>();
    const [categoryRequired, setCategoryRequired] = useState<boolean>(false);
    const [categoryMultiple, setCategoryMultiple] = useState<boolean>(false);
    const [toppingMultiple, setToppingMultiple] = useState<boolean>(false);
    const [isOpen, setIsOpen] = useState(false);

    useEffect(() => {
        setTopping(toppingProp);
        setCategoryRequired(toppingProp?.category?.maxQty === 1);
        setCategoryMultiple(toppingProp?.category?.maxQty > 1);
        setToppingMultiple(toppingProp?.category?.minQty > 1);
    }, [toppingProp]);

    const toggleDetails = () => {
        setIsOpen(!isOpen);
    };

    const handleToppingCheckbox = (topping: any) => {
        if (!topping.multiple) {
            toppingProp = { ...toppingProp }
        }
        setSelectedTopping(topping);
    }

    const totalSelected = multipleChecked?.reduce((acc: number, item: any) => acc + (item.quantity || 1), 0) || 0;

    const renderToppings = () => {
        if (toppingMultiple) {
            const maxQty = topping?.category?.maxQty || 0;
            return topping?.items?.map((item: any) => {
                const selectedItem = multipleChecked?.find((checkedItem: any) => checkedItem.id === item.id);
                return (
                    <ProductInfoToppingItemQuantity
                        key={`${item.id}_${productNumber}`}
                        item={item}
                        setSelectedOption={setSelectedTopping}
                        productNumber={productNumber}
                        quantity={selectedItem?.quantity || 0}
                        totalSelected={totalSelected}
                        maxQty={maxQty}
                    />
                );
            });
        }
        else if (categoryMultiple) {
            const checkedIds = multipleChecked?.map((item: any) => item.id);
            return topping?.items?.map((item: any) =>
                <ProductInfoToppingItemCheckbox key={`${item.id}_${productNumber}`} item={item} setSelectedOption={handleToppingCheckbox} productNumber={productNumber}
                    checked={checkedIds?.includes(item.id)}></ProductInfoToppingItemCheckbox>
            )
        }
        else {
            return topping?.items?.filter((item: any) => item.price > 0)?.map((item: any) =>
                <ProductInfoToppingItem key={`${item.id}_${productNumber}`} item={item} setSelectedOption={setSelectedTopping} productNumber={productNumber}
                    checked={checked?.id === item.id}></ProductInfoToppingItem>
            )
        }
    }

    // if (!topping?.items?.some((item: any) => item.price > 0)) {
    //     return null;
    // }

    return (
        <details open={isOpen} onToggle={toggleDetails} className="">
            <summary className="text-primary font-semibold bg-blue-100 p-2 mb-2 cursor-pointer hover:opacity-70 flex justify-between">
                <p className="w-full flex justify-between text-sm">{topping?.category?.name} {productNumber > 0 && productNumber + 1}
                    {categoryRequired && <span className="bg-red-400 text-white p-1 px-2 text-xs rounded-sm h-6">Obligatorio</span>}
                    {toppingMultiple && (
                        <span className={`${totalSelected >= topping?.category?.minQty ? 'bg-green-500' : 'bg-red-400'} text-white p-1 px-2 text-xs rounded-sm h-6`}>
                            {totalSelected}/{topping?.category?.maxQty}
                            {topping?.category?.minQty !== topping?.category?.maxQty && ` (Mín. ${topping?.category?.minQty})`}
                        </span>
                    )}
                </p>
            </summary>
            {topping && renderToppings()}
        </details>
    );
}
