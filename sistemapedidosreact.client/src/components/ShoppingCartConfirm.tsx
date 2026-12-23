import { useEffect, useState } from "react";
import { formatMoney } from "../utils/FormatMoneyUtil";
import type { Order } from "../interfaces/order";
import { FaCheck } from "react-icons/fa6";
import { CreateOrder } from "../services/order-service";
import { calculateMinutesBetweenDates, dateToString, parseDDMMYYYYHHMM } from "../utils/ParseDateUtil";
import { GetAllParameters } from "../services/parameter-service";
import { ParameterEnum } from "../enums/parameter";
import { formatDateHHMM } from "../utils/FormatDateUtil";
import { isTimeBetweenHours, validateCategorySchedulesForDate } from "../utils/TimeValidation";
import { GetAllCategorySchedules } from "../services/category-schedule-service";
import { GetDaySchedule, IsOpen } from "../services/weekly-schedule-service";
import DatePicker from "./DatePicker";
import Spinner from "./Spinner";
import Delay from "./Delay";

export default function ShoppingCartConfirm({ prop, totalPrice, onConfirm, onClose, onProcess, validationError, categorySchedules: propCategorySchedules }: any) {
    const [loading, setLoading] = useState(false);
    const [verifying, setVerifying] = useState(false);
    const [shoppingCart, setShoppingCart] = useState<any[]>([]);
    const [formData, setFormData] = useState({ name: '', email: '', phone: '' });
    const [errors, setErrors] = useState<any>({});
    const [scheduledOrder, setScheduledOrder] = useState<boolean>(false);
    const [scheduledOrderSpecial, setScheduledOrderSpecial] = useState<boolean>(false);
    const [scheduledSpecialOrder, setScheduledSpecialOrder] = useState<boolean>(false);
    const [minutes, setMinutes] = useState(0);
    const [dateOrderScheduled, setDateOrderScheduled] = useState('');
    const [messageValidation, setMessageValidation] = useState(validationError);
    const [delay, setDelay] = useState<string>('');
    const [parameters, setParameters] = useState<any[]>([]);
    const [loadingParameters, setLoadingParameters] = useState(true);
    const [selectedDate, setSelectedDate] = useState('2026-12-24');
    const [selectedTime, setSelectedTime] = useState('12:00');

    const [categorySchedules, setCategorySchedules] = useState<any[]>(propCategorySchedules || []);

    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);

    useEffect(() => {
        if (!propCategorySchedules || propCategorySchedules.length === 0) {
            GetAllCategorySchedules().then(schedules => {
                if (schedules) setCategorySchedules(schedules);
            });
        } else {
            setCategorySchedules(propCategorySchedules);
        }
    }, [propCategorySchedules]);

    useEffect(() => {
        prop.forEach((item: any) => {
            const catName = item?.category?.name?.toUpperCase();
            if (catName === 'PICADAS' || catName === 'PICADA') {
                setScheduledOrder(true);
            }

            if (catName === 'MENU FIESTAS') {
                setScheduledOrderSpecial(true);
            }

            if (categorySchedules?.some((cs: any) => cs.categoryId === item?.category?.id)) {
                setScheduledOrder(true);
            }
        });

        getDelayParameterByKey();
        setShoppingCart(prop);
    }, [prop, categorySchedules]);

    useEffect(() => {
        if (scheduledOrderSpecial && !dateOrderScheduled) {
            const defaultDateTime = `${selectedDate}T${selectedTime}:00.000`;
            setDateOrderScheduled(formatDateHHMM(defaultDateTime));
            const calcMinutes = calculateMinutesBetweenDates(new Date(), new Date(defaultDateTime));
            if (calcMinutes >= 0) {
                setMinutes(calcMinutes);
            }
        }
    }, [scheduledOrderSpecial]);

    const getDelayParameterByKey = async () => {
        try {
            const allParameters = await GetAllParameters() || [];
            setParameters(allParameters);
            let categoryDelay = '';

            const categoryName = prop[0]?.category?.name?.toUpperCase()?.trim();
            if (categoryName && categoryName !== 'PICADAS' && categoryName !== 'MENU FIESTAS') {
                const customDelayParameter = allParameters.find((p: any) => p.key === `DELAY ${categoryName}`);
                if (customDelayParameter && customDelayParameter.value) {
                    categoryDelay = `${customDelayParameter.value} minutos`;
                }
            }

            if (!categoryDelay) {
                const delayParameter = allParameters.find((p: any) => p.key === ParameterEnum.DELAY);
                if (delayParameter) {
                    categoryDelay = delayParameter.value;
                }
            }

            console.log(categoryDelay)
            if (categoryDelay) setDelay(categoryDelay);
        } finally {
            setLoadingParameters(false);
        }
    }

    const handleSelectedDateChange = (e: any) => {
        setSelectedDate(e.target.value);
        setDateOrderScheduled(formatDateHHMM(`${e.target.value}T${selectedTime}:00.000`));
        const calcMinutes = calculateMinutesBetweenDates(new Date(), new Date(`${e.target.value}T${selectedTime}:00.000`));

        if (calcMinutes < 0) {
            setMessageValidation('El horario de retiro no puede ser inferior al horario actual.');
        }
        else {
            setMessageValidation('');
            setMinutes(calcMinutes);
        }
    };

    const handleSelectedTimeChange = async (e: any) => {
        const newTime = e.target.value;
        const newDateOrderScheduled = formatDateHHMM(`${selectedDate}T${newTime}:00.000`);
        setSelectedTime(newTime);
        setDateOrderScheduled(newDateOrderScheduled);
        const calcMinutes = calculateMinutesBetweenDates(new Date(), new Date(`${selectedDate}T${newTime}:00.000`));

        if (calcMinutes < 0) {
            setMessageValidation('El horario de retiro no puede ser inferior al horario actual.');
        }
        else {
            setMessageValidation('');
            setMinutes(calcMinutes);
            await validate(newDateOrderScheduled);
        }
    };

    const renderCartDetail = () => {
        return shoppingCart.map((item: any) => {
            return (
                <li key={item.id} className="flex flex-col justify-between my-1 decoration-0">
                    <div className="w-full flex justify-between gap-1">
                        <p className="font-semibold w-fit leading-5" style={{ maxWidth: '200px' }}>{item.quantity} x {item.name}</p>
                        <span className="text-green-600">{formatMoney(item.totalPrice)}</span>
                    </div>
                    <p className="text-gray-500">{item.toppings.map((topping: any) => topping.quantity > 1 ? `${topping.quantity} x ${topping.name}` : topping.name).join(', ')}</p>
                </li>
            )
        })
    }

    const handleChange = (event: any) => {
        setFormData({ ...formData, [event?.target.name]: event?.target.value });
    };

    const validate = async (overrideDateScheduled?: string) => {
        const currentDateScheduled = overrideDateScheduled ?? dateOrderScheduled;
        const newErrors: any = {};
        if (!formData.name?.trim()) {
            newErrors!.name = 'Nombre es requerido';
        }

        if (!formData.phone?.trim() && !formData.email?.trim()) {
            newErrors!.contact = 'Debe ingresar al menos un teléfono o correo electrónico';
        }

        if (formData.email && !/\S+@\S+\.\S+/.test(formData.email)) {
            newErrors!.email = 'Formato de mail es incorrecto';
        }

        // PICADAS Y PEDIDOS PROGRAMADOS CON HORARIOS ESPECIALES
        if (scheduledOrder) {
            const now = new Date();
            const dateSelected = parseDDMMYYYYHHMM(dateOrderScheduled);

            if (!dateOrderScheduled) {
                newErrors.hours = 'Debe seleccionar un horario de retiro.';
            } else {
                const hasPicadas = prop.some((item: any) => {
                    const catName = item?.category?.name?.toUpperCase();
                    return catName === 'PICADAS' || catName === 'PICADA';
                });

                if (hasPicadas) {
                    const threeHoursInMilliseconds = 3 * 60 * 60 * 1000;
                    const isValid = await IsOpen({ dayOfWeek: dateToString(dateSelected) }, true);

                    if ((dateSelected.getTime() < (now.getTime() + threeHoursInMilliseconds)) || !isValid) {
                        const dateSchedules = await GetDaySchedule({ dayOfWeek: dateToString(dateSelected) });
                        newErrors.hours = dateSchedules?.isOpen ? `Horario de retiro: ${dateSchedules?.openingScheduleTime || '10:30'} - ${dateSchedules?.closingScheduleTime || '21:00'}hs. Mínimo 3 horas de anticipación.`
                            : `El local se encontrará cerrado durante el día seleccionado. ${dateSchedules?.isException ? '(' + dateSchedules?.description + ')' : ''}`;
                    }
                }

                // Validar categorías que contienen configuraciones especiales
                const specialCategoriesInCart = prop
                    .map((item: any) => item?.category)
                    .filter((cat: any) => cat && categorySchedules?.some((cs: any) => cs.categoryId === cat.id));
                const uniqueCategories: any[] = Array.from(new Map(specialCategoriesInCart.map((c: any) => [c.id, c])).values());

                for (const cat of uniqueCategories) {
                    const validation = validateCategorySchedulesForDate(cat.id, categorySchedules, dateSelected);
                    if (!validation.isValid) {
                        newErrors.hours = `${cat.name}: ${validation.error}`;
                        break;
                    }
                }
            }
        }

        // ESTANDAR HORARIO RETIRO
        if (scheduledSpecialOrder) {
            const dateSelected = parseDDMMYYYYHHMM(dateOrderScheduled);
            const isValid = await IsOpen({ dayOfWeek: dateToString(dateSelected) }, false);
            if (!isValid) {
                const dateSchedules = await GetDaySchedule({ dayOfWeek: dateToString(dateSelected) });
                newErrors.hours = dateSchedules?.isOpen ? `Horario de retiro: ${dateSchedules?.openingTime || '10:30'} - ${dateSchedules?.closingTime || '21:00'}hs.`
                    : `El local se encontrará cerrado durante el día seleccionado. ${dateSchedules?.isException ? '(' + dateSchedules?.description + ')' : ''}`;
            }

            const calcMinutes = calculateMinutesBetweenDates(new Date(), dateSelected);
            const minimumDelayMinutes = parseInt(delay) || 0;
            if (calcMinutes < minimumDelayMinutes) {
                newErrors.hours = `El horario de retiro debe respetar la demora actual de ${delay.includes('min') ? delay : delay + ' minutos'}.`;
            }
        }

        //MENU FIESTAS
        if (scheduledOrderSpecial) {
            const timeToValidate = currentDateScheduled.split(' ')[1] || selectedTime;
            const isValid = isTimeBetweenHours(timeToValidate, '09:00', '15:00');

            if (!isValid) {
                newErrors!.hours = `Horario de retiro: 09 - 15hs.`;
            }
        }

        setErrors(newErrors);
        setVerifying(false);
        return Object.keys(newErrors).length === 0;
    };


    const handleConfirm = async (event?: any) => {
        event?.preventDefault();
        setVerifying(true);
        if (await validate()) {
            await createOrder();
            setFormData({ name: '', email: '', phone: '' });
        }
    }

    const handleDate = (event?: any) => {
        const date = new Date(event);
        if (!isNaN(date.getTime())) {
            setDateOrderScheduled(formatDateHHMM(event.toISOString()));
            const calcMinutes = calculateMinutesBetweenDates(new Date(), event);
            const minimumDelayMinutes = parseInt(delay) || 0;

            if (calcMinutes < 0) {
                setMessageValidation('El horario de retiro no puede ser inferior al horario actual.');
            }
            else if (calcMinutes < minimumDelayMinutes && !scheduledOrder) {
                setMessageValidation(`El horario de retiro debe respetar la demora actual de ${delay.includes('min') ? delay : delay + ' minutos'}.`);
            }
            else {
                setMessageValidation('');
                setMinutes(calcMinutes);

                // Validación inmediata para configuraciones especiales de categorías
                if (scheduledOrder) {
                    const specialCategoriesInCart = prop
                        .map((item: any) => item?.category)
                        .filter((cat: any) => cat && categorySchedules?.some((cs: any) => cs.categoryId === cat.id));
                    const uniqueCategories: any[] = Array.from(new Map(specialCategoriesInCart.map((c: any) => [c.id, c])).values());

                    let categoryError = '';
                    for (const cat of uniqueCategories) {
                        const validation = validateCategorySchedulesForDate(cat.id, categorySchedules, date);
                        if (!validation.isValid) {
                            categoryError = `${cat.name}: ${validation.error}`;
                            break;
                        }
                    }
                    setErrors((prev: any) => ({ ...prev, hours: categoryError }));
                }
            }
        }
    }

    const createOrder = async () => {
        setLoading(true);
        onProcess(true);
        //console.log(shoppingCart);

        const shoppingCartOrder: any[] = [];

        shoppingCart.forEach((item: any) => {
            const productNumbersToppings = item?.toppings?.map((topping: any) => topping.productNumber);
            //const uniqueProductNumbers = [...new Set(productNumbersToppings)];

            //if (item.quantity > 1 && uniqueProductNumbers.length > 1) {
            if (item.quantity > 1 && productNumbersToppings && productNumbersToppings?.length > 0) {
                for (let i = 0; i < item.quantity; i++) {
                    shoppingCartOrder.push({ ...item, quantity: 1, toppings: item.toppings.filter((topping: any) => topping.productNumber === i) });
                }
            }
            else {
                shoppingCartOrder.push(item);
            }
        })

        const orderDetail = shoppingCartOrder.map((item: any) => ({
            id: 0,
            itemId: item.id,
            itemName: item.name,
            orderDetailId: 0,
            comments: "",
            price: item.price,
            quantity: item.quantity,
            maxLimit: 0,
            sortingPosition: 0,
            orderSubItems: item.toppings?.map((topping: any) => ({
                id: 0,
                itemId: topping.id,
                itemName: topping.name,
                orderItemId: 0,
                price: topping.price,
                quantity: topping.quantity || 1,
                maxLimit: topping.maxLimit || 0,
                sortingPosition: 0
            }))
        }));

        const order: Order = {
            id: 0,
            storeId: 1,
            state: "",
            delay: 0,
            customerName: formData!.name,
            orderStateId: undefined,
            customerId: undefined,
            orderDetail: {
                id: 0,
                orderId: 0,
                deliveryOperationType: "Regular",
                createdAt: dateToString(new Date()),
                cookingTime: scheduledOrder || scheduledOrderSpecial ? minutes : undefined,
                deliveryMethod: "Pickup",
                mesaId: 1,
                cantidadCubiertos: "1",
                paymentMethodId: 1,
                tip: 0,
                deliveryInformationId: undefined,
                deliveryInformation: {
                    id: 0,
                    city: '',
                    completeAdress: '',
                    streetNumber: '',
                    neighborhood: '',
                    complement: scheduledSpecialOrder ? `${formData!.name} - ( ${dateOrderScheduled.split(' ')[1] || '20:00'}hs )` : formData!.name,
                    postalCode: '',
                    streetName: '',
                },
                billingInformationId: 1,
                deliveryDiscountId: 1,
                totalsId: undefined,
                totals: {
                    id: 0,
                    totalProducts: totalPrice,
                    totalDiscounts: 0,
                    totalOrder: totalPrice,
                    totalToPay: totalPrice,
                    chargesId: 0,
                    otherTotalsId: 0,
                    charges: {
                        id: 0,
                        shipping: 0,
                        serviceFee: 0
                    },
                    otherTotals: {
                        id: 0,
                        tip: 0
                    }
                },
                orderItems: orderDetail,
                discounts: [{
                    id: 0,
                    title: "",
                    value: 0,
                    description: "",
                    orderDetailId: 0,
                    itemId: undefined,
                    sku: "",
                    type: "",
                    rawValue: 0,
                    typeValue: "",
                    maxValue: 0,
                    includesToppings: false,
                    percentageBySystem: 0,
                    percentageByPartners: 0,
                    ammountBySystem: 0,
                    ammountByPartners: 0,
                    discountProductUnits: 0,
                    discountProductUnitValue: 0
                }],
            },
            customer: {
                firstName: formData?.name,
                lastName: "",
                phoneNumber: formData?.phone,
                documentNumber: formData?.phone,
                userType: "",
                email: formData?.email
            }
        };

        if (formData?.email) {
            localStorage.setItem('customerEmail', formData.email);
        } else {
            localStorage.removeItem('customerEmail');
        }

        if (formData?.phone) {
            localStorage.setItem('customerPhoneNumber', formData.phone);
        } else {
            localStorage.removeItem('customerPhoneNumber');
        }

        //console.log(order);
        let response = await CreateOrder(order);

        if (response) {
            const allParameters = parameters.length > 0 ? parameters : await GetAllParameters() || [];
            let messageDelay = '';

            const categoryName = shoppingCart[0]?.category?.name?.toUpperCase()?.trim();
            if (categoryName && categoryName !== 'PICADAS' && categoryName !== 'MENU FIESTAS') {
                const customDelayParameter = allParameters.find((p: any) => p.key === `DELAY ${categoryName}`);
                if (customDelayParameter && customDelayParameter.value) {
                    messageDelay = `\nPuede retirarlo dentro de ${customDelayParameter.value} minutos.`;
                }
            }

            if (!messageDelay) {
                const delayParameter = allParameters.find((p: any) => p.key === ParameterEnum.DELAY);
                messageDelay = delayParameter?.value ? `\nPuede retirarlo dentro de ${delayParameter?.value}.` : '';
            }

            messageDelay = (response?.orderDetail?.cookingTime! > 0 || scheduledSpecialOrder) && dateOrderScheduled != '' ? `\nPuede retirarlo a partir de ${dateOrderScheduled}hs.` : messageDelay;

            setLoading(false);
            onProcess(false);
            //showToast({ title: `Código: ${response?.id}`, description: `Su pedido está en proceso.` });
            onConfirm({ title: `Código: ${response?.id}`, description: `Su pedido está en proceso. ${messageDelay}` });
        }
        else {
            setLoading(false);
            onProcess(false);
            onClose();
        }
    }

    const handleCheckboxScheduled = () => {
        setMessageValidation(scheduledSpecialOrder ? validationError : "");
        setScheduledSpecialOrder(!scheduledSpecialOrder);
    }



    return (<>
        {loadingParameters ? <Spinner text={"Cargando información..."} />
            : loading
                ? <Spinner text={"Generando pedido..."} />
                : <div>
                    <h3 className="text-primary font-semibold">Resumen de compra</h3>
                    <ul>{renderCartDetail()}</ul>
                    <form className="mt-5 mb-3">
                        <h3 className="text-primary font-semibold">Datos de contacto</h3>
                        <div className="flex justify-between my-3">
                            <label htmlFor="name" className="text-secondary text-sm font-semibold mr-2">Nombre:</label>
                            <input type="text" id="name" name="name" className="border border-gray-400 rounded-sm px-2"
                                value={formData?.name} onChange={handleChange} />
                        </div>
                        <div className="flex justify-between my-3">
                            <label htmlFor="phone" className="text-secondary text-sm font-semibold mr-2">Teléfono:</label>
                            <input type="text" id="phone" name="phone" className="border border-gray-400 rounded-sm px-2"
                                value={formData?.phone} onChange={handleChange} />
                        </div>
                        <div className="flex justify-between my-3">
                            <label htmlFor="email" className="text-secondary text-sm font-semibold mr-2">Correo:</label>
                            <input type="text" id="email" name="email" className="border border-gray-400 rounded-sm px-2"
                                value={formData?.email} onChange={handleChange} />
                        </div>
                        <section className="flex flex-col">
                            {errors.name && <span className="text-red-600">* {errors.name}</span>}
                            {errors.contact && <span className="text-red-600">* {errors.contact}</span>}
                            {errors.email && <span className="text-red-600">* {errors.email}</span>}
                            {errors.phone && <span className="text-red-600">* {errors.phone}</span>}
                        </section>

                        {/* ESTANDAR, NO PICADAS, NO MENU FIESTAS - DELAY */}
                        {!scheduledOrder && !scheduledOrderSpecial && <section className="flex flex-col mt-3">
                            <Delay delay={delay} />
                        </section>}

                        {/* ESTANDAR, NO PICADAS, NO MENU FIESTAS - CHECKBOX */}
                        {!scheduledOrder && !scheduledOrderSpecial && <div className="flex justify-between items-center my-3">
                            <label htmlFor="updateMenu" className="text-gray-600 text-sm mr-2">Seleccionar horario de retiro:</label>
                            <input type="checkbox" className="border border-gray-400 rounded-sm px-2 text-sm"
                                onChange={handleCheckboxScheduled} checked={scheduledSpecialOrder} />
                        </div>}

                        {/* ESTANDAR, NO PICADAS, NO MENU - HORARIO RETIRO CHECKED*/}
                        {scheduledSpecialOrder && !scheduledOrder && <section className="mt-3">
                            <h3 className="text-primary font-semibold mt-3">Horario de retiro</h3>
                            <DatePicker date={today} emitDate={handleDate}></DatePicker>
                        </section>}

                        {/* PICADAS */}
                        {scheduledOrder && <section className="">
                            <h3 className="text-primary font-semibold mt-3">Horario de retiro</h3>
                            <DatePicker date={today} emitDate={handleDate}></DatePicker>
                        </section>}

                        {/* MENU FIESTAS */}
                        {scheduledOrderSpecial && <section className="flex flex-col mt-3">
                            <h3 className="text-primary font-semibold mt-3">Horario de retiro</h3>
                            <div className="flex gap-3 justify-between my-2">
                                <p className="text-md mt-1">Seleccione Día:</p>
                                <select className="w-30 px-1 rounded-sm text-sm" value={selectedDate} onChange={handleSelectedDateChange}>
                                    <option value="2026-12-24">24/12/2026</option>
                                    <option value="2026-12-31">31/12/2026</option>
                                </select>
                            </div>

                            <div className="flex gap-3 justify-between mt-2 mb-4">
                                <p className="text-md mt-1">Seleccione Horario:</p>
                                <input className="w-30 px-2 rounded-sm text-sm"
                                    type="time"
                                    value={selectedTime}
                                    min="09:00"
                                    max="15:00"
                                    onChange={handleSelectedTimeChange}
                                />
                            </div>
                            <p className="text-center text-primary text-shadow-sm font-light leading-6 my-2 whitespace-break-spaces" style={{ maxWidth: '360px' }}>
                                El pedido debe ser reservado abonando el 50% del valor total.
                                Comuníquese a través de nuestro whatsapp o instagram luego de confirmar el pedido.
                            </p>
                        </section>}

                        {messageValidation && <p className="text-center text-red-500 text-shadow-sm font-light leading-6 my-2" style={{ maxWidth: '360px' }}>{messageValidation}</p>}

                        <footer>
                            {verifying ? <Spinner text={"Generando pedido..."} />
                                : <button className="button__primary m-auto my-3 flex items-center gap-2" onClick={handleConfirm}
                                    disabled={Boolean((messageValidation && messageValidation !== '') || (errors?.hours && errors?.hours !== ''))}>
                                    <FaCheck />Confirmar <div></div>
                                </button>}
                        </footer>

                        <section className="flex flex-col">
                            {errors.hours && <span className="text-red-600 text-center">* {errors?.hours}</span>}
                        </section>
                    </form>
                </div>}
    </>)
}
