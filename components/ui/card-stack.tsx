// @/components/ui/card-stack.tsx

"use client";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

type CardItem = {
  id: number;
  name: string;
  designation: string;
  content: React.ReactNode;
};

export const CardStack = ({
  items,
  offset,
  scaleFactor,
}: {
  items: CardItem[];
  offset?: number;
  scaleFactor?: number;
}) => {
  const CARD_OFFSET = offset || 10;
  const SCALE_FACTOR = scaleFactor || 0.06;

  return (
    <div className="relative h-60 w-60 md:h-60 md:w-96">
      {items.map((card, index) => {
        return (
          <motion.div
            key={card.id}
            className="absolute h-60 w-60 md:h-60 md:w-96"
            style={{
              transformOrigin: "top center",
            }}
            animate={{
              top: index * -CARD_OFFSET,
              scale: 1 - index * SCALE_FACTOR,
              zIndex: items.length - index,
            }}
            transition={{
              type: "spring",
              stiffness: 300,
              damping: 30,
            }}
          >
            <Card className="h-full w-full flex flex-col justify-between shadow-xl dark:border-white/[0.1] shadow-black/[0.1] dark:shadow-white/[0.05]">
              <CardContent className="flex-1 flex flex-col justify-center">
                {card.content}
              </CardContent>
              
              <CardHeader className="mt-auto">
                <CardTitle>
                  {card.name}
                </CardTitle>
                <CardDescription>
                  {card.designation}
                </CardDescription>
              </CardHeader>
            </Card>
          </motion.div>
        );
      })}
    </div>
  );
};
