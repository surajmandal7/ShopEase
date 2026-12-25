import "./OrderTracking.css";
import "./OnlinePayment.css";

const stages = [
  "Placed",
  "Confirmed",
  "Processing",
  "Shipped",
  "Delivered"
];

function OrderTracking({ status }) {

  const currentStep = stages.indexOf(status);

  if (status === "Awaiting Payment") {
    return (
      <div className="tracking-card">
        <h2>Order Tracking</h2>
        <div className="shopease-awaiting-panel">
          <h3>Awaiting payment</h3>
          <p>Tracking will begin after the online payment has been verified.</p>
        </div>
      </div>
    );
  }

  // Handle cancelled orders

  if (status === "Cancelled") {
    return (
      <div className="tracking-card">

        <h2>Order Tracking</h2>

        <div className="tracking-cancelled">
          <div className="tracking-cancelled-icon" aria-hidden="true">×</div>
          <h3>Order Cancelled</h3>
          <p>This order has been cancelled and will not be shipped.</p>
        </div>

      </div>
    );
  }

  if (currentStep === -1) {
    return (
      <div className="tracking-card">
        <h2>Order Tracking</h2>
        <p>Tracking information is unavailable.</p>
      </div>
    );
  }

  return (

    <div className="tracking-card">

      <h2>Order Tracking</h2>

      <ol className="tracking-steps">

        {stages.map((stage, index) => {

          const completed = index < currentStep;
          const active = index === currentStep;

          return (

            <li
              key={stage}
              className={`tracking-step ${
                completed
                  ? "completed"
                  : active
                    ? "active"
                    : "pending"
              }`}
              aria-current={active ? "step" : undefined}
            >

              <div className="tracking-circle">
                {completed ? "✓" : index + 1}
              </div>

              <h4>{stage}</h4>

              <p>
                {completed
                  ? "Completed"
                  : active
                    ? "Current"
                    : "Pending"}
              </p>

            </li>

          );

        })}

      </ol>

    </div>

  );
}

export default OrderTracking;
