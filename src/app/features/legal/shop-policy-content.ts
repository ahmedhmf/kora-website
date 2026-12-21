export type ShopPolicyKind = 'return' | 'shipping';
export type ShopPolicyLocale = 'en' | 'ar';
interface PolicySection { heading: string; paragraphs: readonly string[]; }
interface PolicyCopy { heading: string; description: string; sections: readonly PolicySection[]; }

export const SHOP_POLICY_COPY: Record<ShopPolicyKind, Record<ShopPolicyLocale, PolicyCopy>> = {
  return: {
    en: {
      heading: 'Returns & warranty',
      description: 'KORA’s return, refund and two-year manufacturing warranty policy for purchases in Egypt.',
      sections: [
        { heading: 'Returns within 14 days', paragraphs: [
          'You may return or exchange a product within 14 days of receiving it without giving a reason and without additional cost, subject to the applicable exceptions under Egyptian consumer protection law.',
          'For a change-of-mind return, the product should remain in the condition in which you received it. Exceptions may apply, for example to products changed by the customer or custom-made products that conform to the customer’s specifications. These exceptions do not remove your rights in respect of defective products.',
        ]},
        { heading: 'Defective or incorrect products within 30 days', paragraphs: [
          'If a product is defective, does not match the agreed specifications or is unsuitable for its agreed purpose, you may request a replacement or return it for a refund within 30 days of receipt, at no additional cost.',
          'For qualifying defective-product returns, the replacement or refund is provided within one week of your request, in accordance with applicable consumer protection requirements. Refunds are made using the original payment method.',
        ]},
        { heading: 'Two-year manufacturing warranty', paragraphs: [
          'KORA provides a two-year warranty from receipt for verified manufacturing defects in its products. Examples include defective stitching or thermal bonding, material defects, manufacturing-related bladder or valve faults and abnormal deformation caused by a manufacturing defect.',
          'The warranty does not cover ordinary wear, external punctures, damage due to misuse, incorrect inflation, unsuitable playing surfaces, improper storage or unauthorized modifications, where the damage is not caused by a manufacturing defect.',
          'Contact KORA for assessment and the applicable repair, replacement or refund remedy in accordance with your warranty and statutory rights. This warranty does not limit any rights you have under Egyptian consumer protection law.',
        ]},
        { heading: 'How to request a return or warranty claim', paragraphs: [
          'Contact us at info@korafc.com with your order number or proof of purchase, the product concerned and, if relevant, a short description of the problem. Photos can help us assess a defect if available.',
          'We will provide the appropriate return instructions. Do not send the product to an unconfirmed address. This process does not limit the statutory return period or your right to a remedy.',
        ]},
      ],
    },
    ar: {
      heading: 'سياسة الاسترجاع والضمان',
      description: 'سياسة كورا للاستبدال والاسترجاع واسترداد المبلغ وضمان عيوب التصنيع لمدة سنتين للمشتريات داخل مصر.',
      sections: [
        { heading: 'الاستبدال والاسترجاع خلال 14 يوماً', paragraphs: [
          'يحق لك استبدال المنتج أو إرجاعه خلال 14 يوماً من تاريخ استلامه دون إبداء أسباب ودون تحمل أي تكلفة إضافية، مع مراعاة الاستثناءات المقررة بموجب قانون حماية المستهلك المصري.',
          'في حالة العدول عن الشراء، ينبغي أن يكون المنتج بالحالة التي استلمته عليها. قد تنطبق استثناءات، مثل المنتجات التي تغيرت حالتها بسبب المستهلك أو المنتجات المصنوعة وفق مواصفات خاصة طلبها المستهلك وكانت مطابقة لها. ولا تؤثر هذه الاستثناءات على حقوقك في حالة وجود عيب بالمنتج.',
        ]},
        { heading: 'المنتجات المعيبة أو غير المطابقة خلال 30 يوماً', paragraphs: [
          'إذا كان المنتج معيباً أو غير مطابق للمواصفات المتفق عليها أو للغرض المتفق عليه من شرائه، يحق لك طلب استبداله أو إرجاعه واسترداد قيمته خلال 30 يوماً من تاريخ استلامه، دون أي تكلفة إضافية.',
          'في حالات الاسترجاع بسبب العيوب المستوفية للشروط القانونية، يتم الاستبدال أو رد القيمة خلال أسبوع من تاريخ تقديم الطلب، وفقاً لمتطلبات حماية المستهلك المعمول بها، وبنفس طريقة الدفع الأصلية عند رد القيمة.',
        ]},
        { heading: 'ضمان عيوب التصنيع لمدة سنتين', paragraphs: [
          'تقدم كورا ضماناً لمدة سنتين من تاريخ الاستلام ضد عيوب التصنيع المثبتة في منتجاتها. ومن أمثلتها عيوب الخياطة أو اللحام الحراري، وعيوب الخامات، وعيوب البالونة الداخلية أو الصمام الناتجة عن التصنيع، والتشوه غير الطبيعي الناتج عن عيب في التصنيع.',
          'لا يشمل الضمان الاستهلاك الطبيعي، أو الثقوب الناتجة عن أجسام خارجية، أو التلف الناتج عن سوء الاستخدام أو النفخ غير الصحيح أو اللعب على أسطح غير مناسبة أو التخزين الخاطئ أو التعديلات غير المصرح بها، ما لم يكن التلف ناتجاً عن عيب في التصنيع.',
          'تواصل معنا لفحص المنتج وتحديد الإجراء المناسب من إصلاح أو استبدال أو رد القيمة وفقاً للضمان وحقوقك القانونية. لا يحد هذا الضمان من أي حقوق يكفلها لك قانون حماية المستهلك المصري.',
        ]},
        { heading: 'كيفية تقديم طلب الاسترجاع أو الضمان', paragraphs: [
          'تواصل معنا عبر info@korafc.com مع رقم الطلب أو ما يثبت الشراء، وبيانات المنتج، ووصف مختصر للمشكلة إن وجدت. يمكن إرفاق صور للمساعدة في تقييم العيب إن أمكن.',
          'سنزودك بتعليمات إرجاع المنتج المناسبة. لا ترسل المنتج إلى عنوان غير مؤكد. لا تحد هذه الإجراءات من المدة القانونية للاسترجاع أو حقك في الإجراء المناسب.',
        ]},
      ],
    },
  },
  shipping: {
    en: {
      heading: 'Shipping & delivery',
      description: 'Delivery information for KORA orders in Egypt, including the current status of our shipping arrangements.',
      sections: [
        { heading: 'Delivery within Egypt', paragraphs: [
          'KORA is currently finalizing its arrangements with third-party delivery providers for orders within Egypt. Service coverage and delivery timeframes have not yet been confirmed.',
        ]},
        { heading: 'Shipping fees and order totals', paragraphs: [
          'No fixed shipping rates or free-shipping threshold have been announced. When delivery is available, the checkout displays the applicable shipping charge and full order total before you confirm your order.',
          'If delivery is not available for your address or the expected delivery time has not been communicated, contact KORA before placing an order.',
        ]},
        { heading: 'Delivery questions', paragraphs: [
          'For current delivery availability or help with an existing order, contact info@korafc.com. We will update this policy once shipping arrangements are finalized.',
        ]},
      ],
    },
    ar: {
      heading: 'سياسة الشحن والتوصيل',
      description: 'معلومات توصيل طلبات كورا داخل مصر والحالة الحالية لترتيبات الشحن.',
      sections: [
        { heading: 'التوصيل داخل مصر', paragraphs: [
          'تعمل كورا حالياً على إنهاء ترتيباتها مع شركات الشحن الخارجية لتوصيل الطلبات داخل مصر. لم يتم تأكيد مناطق التغطية ومدد التوصيل بعد.',
        ]},
        { heading: 'تكلفة الشحن وإجمالي الطلب', paragraphs: [
          'لم يتم الإعلان عن أسعار شحن ثابتة أو حد أدنى للشحن المجاني. عند توفر التوصيل، تظهر تكلفة الشحن المطبقة وإجمالي الطلب قبل تأكيده في صفحة إتمام الطلب.',
          'إذا لم يكن التوصيل متاحاً لعنوانك أو لم يتم إبلاغك بالمدة المتوقعة للتوصيل، يرجى التواصل مع كورا قبل تقديم الطلب.',
        ]},
        { heading: 'استفسارات التوصيل', paragraphs: [
          'للاستفسار عن توفر التوصيل حالياً أو طلب المساعدة بشأن طلب قائم، تواصل معنا عبر info@korafc.com. سيتم تحديث هذه السياسة بعد الانتهاء من ترتيبات الشحن.',
        ]},
      ],
    },
  },
};
